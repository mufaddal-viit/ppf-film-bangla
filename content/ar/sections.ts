import type { LocaleContentInput } from '../../src/lib/content/schema';

/**
 * Arabic translation of content/en/sections.ts. The about, founder and why-choose-us text
 * translates the client's approved English copy. Have a native speaker proofread.
 */
export const sections: LocaleContentInput['sections'] = {
  'home-hero': {
    key: 'hero',
    eyebrow: 'حماية PPF والعناية بالسيارات · دبي',
    wordmark: 'PHANTOM',
    heading: 'حماية متكاملة للسيارة وتجميلها وصيانتها',
    headingHighlight: 'حماية متكاملة',
    subheading:
      'أفلام حماية الطلاء والطلاء السيراميكي وتظليل النوافذ وطلاء السيارات وتلميعها وتغيير الزيت، كلها تحت سقف واحد في القوز، دبي.',
    stats: [
      { icon: 'clock', value: '+{yearsOfExperience}', label: 'سنوات من الخبرة' },
      { icon: 'badge-check', value: '+{jobsCompleted}', label: 'عميل راضٍ' },
      { icon: 'star', value: '{ratingValue}', label: 'تقييم Google' },
      { icon: 'shield-check', value: '{warrantyYearsMaxNumber} سنوات', label: 'ضمان يصل إلى' },
    ],
    primaryCta: { action: 'whatsapp', label: 'اطلب عرض سعر مجاني' },
    secondaryCta: { action: 'route', label: 'خدماتنا', href: '/services' },
    media: {
      type: 'image',
      image: {
        src: '/images/hero/car-blue.webp',
        alt: 'سيارة كوبيه رياضية بيضاء محمية بفيلم حماية طلاء شفاف، منظر جانبي',
        width: 2049,
        height: 606,
      },
    },
    serviceChips: [],
  },
  'home-about': {
    key: 'story',
    eyebrow: 'عناية متكاملة بالسيارات',
    heading: 'أكثر من PPF. عناية متكاملة بسيارتك.',
    body: [
      'تقدّم Phantom PPF & Auto Care خدمات احترافية لحماية السيارات وتجميلها وترميمها وصيانتها في الإمارات.',
      'سواء أردت حماية سيارة جديدة، أو تغيير مظهرها، أو إصلاح طلاء متضرر، أو تحسين راحة المقصورة، أو إنجاز الصيانة الدورية، توفّر لك Phantom حلولًا مصمّمة لسيارتك تحت سقف واحد.',
    ],
    image: {
      src: '/images/about/ppf-installation-dubai.webp',
      alt: 'لقطة قريبة لتركيب فيلم حماية طلاء شفاف على هيكل سيارة لامع',
      width: 1200,
      height: 760,
    },
    caption: 'بإشراف المؤسس. عناية وتفصيل دقيق من الفحص حتى التسليم.',
    imageSide: 'start',
  },
  'home-services': {
    key: 'servicesGrid',
    heading: 'خدماتنا',
    intro: 'حماية لطلاء سيارتك وزجاجها، يركّبها فريق Phantom في دبي.',
    serviceSlugs: [],
  },
  'home-why': {
    key: 'whyChooseUs',
    heading: 'دقة تراها بعينك. وحماية تثق بها.',
    points: [
      {
        icon: 'sparkles',
        title: 'عناية متكاملة بالسيارات',
        body: 'خدمات الحماية والتجميل والترميم والصيانة من فريق محترف واحد.',
      },
      {
        icon: 'badge-check',
        title: 'تركيب دقيق',
        body: 'تجهيز دقيق للسطح، وتطبيق متقن، وتشطيب مفصّل.',
      },
      {
        icon: 'shield',
        title: 'حواف غير مرئية',
        body: 'تركيبات PPF مصمّمة لحواف نظيفة وغير ملحوظة واحترافية.',
      },
      {
        icon: 'star',
        title: 'مواد ممتازة',
        body: 'أفلام سيارات عالية الجودة، وخيارات STEK USA الأصلية، وطلاءات سيراميكية، ودهانات، ومنتجات صيانة.',
      },
      {
        icon: 'road',
        title: 'حلول تناسب كل سيارة',
        body: 'توصيات مصمّمة حسب السيارة واستخدامها وحالتها وميزانية العميل.',
      },
      {
        icon: 'shield-check',
        title: 'مشاريع بإشراف شخصي',
        body: 'يتابع المؤسس ومتخصصو الورشة ذوو الخبرة كل مشروع.',
      },
    ],
  },
  'home-founder': {
    key: 'story',
    eyebrow: 'المؤسس والرئيس التنفيذي',
    heading: 'تعرّف على Mahid',
    body: [
      'بخبرة تزيد على عشر سنوات في أرقى ورش السيارات في الإمارات، أسّس Mahid شركة Phantom PPF بمهمة واضحة: أن يرتقي بحماية السيارات إلى مستوى الفن.',
      'يحظى بثقة عملاء من النخبة، ويُعرف بشغفه بالحواف غير المرئية، ويشرف بنفسه على كل مشروع يدخل استوديو Phantom.',
      'يجمع أسلوبه بين الخبرة التقنية والمواد الممتازة والاهتمام الدقيق بالتفاصيل، لتحظى كل سيارة بعناية استثنائية.',
    ],
    signature: 'Mahid - مؤسس Phantom PPF',
    image: {
      src: '/images/about/mahid-founder-phantom-ppf.webp',
      alt: 'Mahid، مؤسس Phantom PPF ورئيسها التنفيذي',
      width: 760,
      height: 980,
    },
    imageSide: 'end',
  },
  'home-contact': {
    key: 'contactCta',
    heading: 'اطلب عرض سعر مجاني',
    intro: 'أخبرنا عن سيارتك وسنتواصل معك عبر الهاتف أو واتساب. نعمل يوميًا من 9 صباحًا حتى 9 مساءً في القوز، دبي.',
    formVariant: 'contact',
    showMap: true,
  },
  'contact-form': {
    key: 'contactCta',
    heading: 'أرسل لنا رسالة',
    intro: 'اتصل بنا أو راسلنا عبر واتساب أو البريد الإلكتروني أو استخدم النموذج أدناه.',
    formVariant: 'contact',
    showMap: true,
  },
};
