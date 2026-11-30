/** Shown in place of the photo picker while file storage (Cloudflare R2) is not set up. */
export function PhotoUnavailable() {
  return (
    <p className="c-admin-muted rounded-md border border-dashed p-3 text-sm">
      Photo storage is not set up yet, so photos cannot be added. Fill in the four R2_ settings (see .env.example) and
      restart the app.
    </p>
  );
}
