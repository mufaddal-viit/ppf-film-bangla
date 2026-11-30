'use client';

import { Camera, ImagePlus, X } from 'lucide-react';
import { useEffect, useRef, useState, useSyncExternalStore, type DragEvent } from 'react';

/** Photos are shrunk in the browser to this size before upload; the server re-encodes them anyway. */
const MAX_SIDE = 2000;
const SMALL_ENOUGH_BYTES = 1.5 * 1024 * 1024;

type PhotoInputProps = { name?: string; accept: string };

/** Touch devices have a camera to offer; on a laptop a camera button would only open files again. */
const COARSE_POINTER = '(pointer: coarse)';
const subscribePointer = (onChange: () => void) => {
  const query = window.matchMedia(COARSE_POINTER);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const isTouchDevice = () => window.matchMedia(COARSE_POINTER).matches;

/**
 * Vehicle photo picker. "Take photo" opens the camera on phones and tablets; "Choose photo" opens the
 * gallery or the file browser on every device; on a laptop a photo can also be dropped on the box.
 * Whichever way it comes, a large photo is scaled down to a JPEG before it is sent, so uploads stay
 * small. If the browser cannot read the file it is sent as is and the server explains what is wrong.
 */
export function PhotoInput({ name = 'photo', accept }: PhotoInputProps) {
  const fieldRef = useRef<HTMLInputElement>(null); // the input the form submits
  const cameraRef = useRef<HTMLInputElement>(null);
  const galleryRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const hasCamera = useSyncExternalStore(subscribePointer, isTouchDevice, () => false);
  const [dragging, setDragging] = useState(false);

  useEffect(() => {
    const form = fieldRef.current?.form;
    const clear = () => setPreview(null);
    form?.addEventListener('reset', clear);
    return () => form?.removeEventListener('reset', clear);
  }, []);

  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  async function pickFile(file: File | undefined) {
    const field = fieldRef.current;
    if (!file || !field) return;
    const chosen = await shrink(file).catch(() => file);
    const transfer = new DataTransfer();
    transfer.items.add(chosen);
    field.files = transfer.files;
    setPreview(URL.createObjectURL(chosen));
  }

  function clear() {
    for (const input of [fieldRef.current, cameraRef.current, galleryRef.current]) if (input) input.value = '';
    setPreview(null);
  }

  function onDrop(event: DragEvent<HTMLDivElement>) {
    event.preventDefault();
    setDragging(false);
    const file = [...event.dataTransfer.files].find((f) => f.type.startsWith('image/'));
    void pickFile(file);
  }

  return (
    <div
      className="grid gap-3 rounded-md border border-dashed p-3"
      data-dragging={dragging || undefined}
      style={dragging ? { borderColor: 'currentColor' } : undefined}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={onDrop}
    >
      <input ref={fieldRef} type="file" name={name} accept={accept} hidden />
      <input
        ref={cameraRef}
        type="file"
        accept="image/*"
        capture="environment"
        hidden
        onChange={(e) => void pickFile(e.currentTarget.files?.[0])}
      />
      <input
        ref={galleryRef}
        type="file"
        accept={accept}
        hidden
        onChange={(e) => void pickFile(e.currentTarget.files?.[0])}
      />

      {preview ? (
        <div className="flex items-end gap-3">
          {/* A local blob: URL, so next/image has nothing to optimise. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={preview} alt="Selected vehicle photo" className="h-28 w-44 rounded-md object-cover" />
          <button type="button" className="c-button inline-flex items-center gap-1" onClick={clear}>
            <X className="h-4 w-4" aria-hidden="true" focusable="false" />
            Clear
          </button>
        </div>
      ) : (
        <p className="c-admin-muted text-sm">
          {hasCamera ? 'Take a photo of the car or pick one from the gallery.' : 'Drop a photo here, or choose one.'}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        {hasCamera && (
          <button
            type="button"
            className="c-button inline-flex items-center gap-1"
            onClick={() => cameraRef.current?.click()}
          >
            <Camera className="h-4 w-4" aria-hidden="true" focusable="false" />
            Take photo
          </button>
        )}
        <button
          type="button"
          className="c-button inline-flex items-center gap-1"
          onClick={() => galleryRef.current?.click()}
        >
          <ImagePlus className="h-4 w-4" aria-hidden="true" focusable="false" />
          {preview ? 'Choose another' : 'Choose photo'}
        </button>
      </div>
    </div>
  );
}

async function shrink(file: File): Promise<File> {
  if (!file.type.startsWith('image/')) return file;
  const bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' });
  try {
    const scale = Math.min(1, MAX_SIDE / Math.max(bitmap.width, bitmap.height));
    if (scale === 1 && file.size <= SMALL_ENOUGH_BYTES) return file;
    const canvas = document.createElement('canvas');
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    const context = canvas.getContext('2d');
    if (!context) return file;
    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/jpeg', 0.85));
    if (!blob || blob.size >= file.size) return file;
    return new File([blob], `${file.name.replace(/\.[^.]+$/, '') || 'photo'}.jpg`, { type: 'image/jpeg' });
  } finally {
    bitmap.close();
  }
}
