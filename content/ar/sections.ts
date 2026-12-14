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
      { icon: 'shield-check', value: '{warrantyYearsMaxNumber} سنة', label: 'ضمان يصل إلى' },
    ],
    primaryCta: { action: 'whatsapp', label: 'اطلب عرض سعر مجاني' },
    secondaryCta: { action: 'route', label: 'منتجاتنا', href: '/services' },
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
    heading: 'منتجاتنا',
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
  'home-showcase': {
    key: 'showcase',
    heading: 'مصمم ليحفظ',
    slides: [
      {
        image: {
          src: '/images/showcase/1.jpg',
          alt: 'شيفروليه كورفيت سوداء وحمراء من الأعلى',
          width: 1920,
          height: 1080,
        },
        title: 'محمية اليوم ولسنوات قادمة',
        body: 'الزمن يغيّر كل شيء، إلا ما هو محمي.',
      },
      {
        image: {
          src: '/images/showcase/2.jpg',
          alt: 'قطرات ماء على هيكل أسود لامع بجانب المصباح الأمامي',
          width: 1920,
          height: 1080,
        },
        title: 'Phantom Apex لامع 8.5 ميل',
        body: 'أسمك أفلامنا ذاتية الإصلاح: أقصى حماية مع لمعان عميق.',
      },
      {
        image: {
          src: '/images/showcase/3.jpg',
          alt: 'سيارة سيدان سوداء بنوافذ جانبية مظللة داكنة',
          width: 1920,
          height: 1080,
        },
        title: 'Phantom Opal لامع 7.5 ميل',
        body: 'حماية لامعة ذاتية الإصلاح للقيادة اليومية بقيمة ممتازة.',
      },
      {
        image: {
          src: '/images/showcase/4.jpg',
          alt: 'مطر على الزجاج الأمامي وغطاء محرك سيارة كلاسيكية',
          width: 1920,
          height: 1080,
        },
        title: 'Phantom Opal مطفي 7.5 ميل',
        body: 'مظهر مطفي ناعم يحمي الطلاء اللامع والطلاء المطفي الأصلي على حد سواء.',
      },
    ],
  },
  'home-trust': {
    key: 'trustStrip',
    heading: 'مصمم لتحمّل قسوة الواقع',
    intro:
      'كل رحلة تترك أثرها: صدمات وحصى وملوثات وتعرّض مستمر لعوامل البيئة. يعمل Phantom PPF كطبقة دفاعية عالية القوة تمتص إجهاد السطح قبل أن يصل إلى طلائك.',
    stats: [
      { label: 'سنة ضمان كحد أقصى', value: { fact: 'warrantyYearsMax' } },
      { label: 'سنوات من الخبرة', value: { fact: 'yearsOfExperience' }, suffix: '+' },
      { label: 'سيارة محمية', value: { fact: 'jobsCompleted' }, suffix: '+' },
      { label: 'تقييم Google', value: { fact: 'rating' } },
    ],
  },
  'home-features': {
    key: 'climate',
    heading: 'فيلم Phantom لحماية الطلاء',
    layout: 'stack',
    intro: 'بتوازن بين الصلابة والرقي، يحافظ فيلم Phantom لحماية الطلاء على ما يميّز سيارتك، اليوم ولسنوات قادمة.',
    points: [
      {
        icon: 'sparkles',
        title: 'وضوح فائق',
        body: 'شفافية عالية تحافظ على لمسة الطلاء الأصلية دون تشويه، وتعزز اللمعان وتحافظ على مظهر المصنع.',
        proof: 'مظهر المصنع دون تشويه',
      },
      {
        icon: 'spray-can',
        title: 'مقاومة البقع',
        body: 'يحمي من بقع الماء وبقايا الحشرات وأوساخ الطريق والبقع الكيميائية الخفيفة لصيانة أسهل.',
        proof: 'بقع الماء، بقايا الحشرات، أوساخ الطريق',
      },
      {
        icon: 'shield-check',
        title: 'سطح ذاتي الإصلاح',
        body: 'تختفي الخدوش البسيطة وآثار التلميع عند التعرض للحرارة، فيبقى السطح ناعماً ونظيفاً.',
        proof: 'تتلاشى الخدوش بالحرارة',
      },
      {
        icon: 'badge-check',
        title: 'التصاق موثوق',
        body: 'مصمم لالتصاق ثابت بالأسطح المطلية، بما يضمن أداءً مستقراً وإزالة نظيفة عند الحاجة.',
        proof: 'إزالة نظيفة عند الحاجة',
      },
    ],
  },
  'home-technology': {
    key: 'climate',
    heading: 'تقنية متقدمة',
    layout: 'accordion',
    intro: 'حماية تعمل بهدوء في الخلفية وتدعم الحفاظ على اللمسة النهائية على المدى الطويل دون عناية مستمرة.',
    points: [
      {
        icon: 'wind',
        title: 'طبقة طاردة للماء',
        body: 'طبقة علوية طاردة للماء تصدّ الماء والأوساخ، فيسهل التنظيف وتقل بقع الماء.',
        proof: 'تنظيف أسهل · بقع ماء أقل',
        image: {
          src: '/images/showcase/2.jpg',
          alt: 'حبيبات الماء على طلاء أسود لامع بجانب المصباح الأمامي',
          width: 1920,
          height: 1080,
        },
      },
      {
        icon: 'shield-check',
        title: 'تقنية اللاصق',
        body: 'لاصق أكريليك هندسي يلتصق بتجانس دون أن يترك أثراً، ويمنع انفصال الحواف.',
        proof: 'دون أثر · دون انفصال الحواف',
        image: {
          src: '/images/about/ppf-installation-dubai.webp',
          alt: 'تركيب فيلم حماية الطلاء الشفاف على لوح سيارة لامع',
          width: 1200,
          height: 760,
        },
      },
      {
        icon: 'sun',
        title: 'مقاومة الاصفرار',
        body: 'مثبتات الأشعة فوق البنفسجية ومضادات الأكسدة تمنع الاصفرار، فيبقى الفيلم شفافاً طوال عمره.',
        proof: 'مقاوم للأشعة فوق البنفسجية · يبقى شفافاً',
        image: {
          src: '/images/facility/1.jpg',
          alt: 'شيفروليه كورفيت سوداء وحمراء من الأعلى',
          width: 1600,
          height: 1067,
        },
      },
    ],
  },
  'home-promise': {
    key: 'facility',
    heading: 'وعدنا',
    intro:
      'في Phantom نلتزم بتقديم حماية للطلاء تحفظ القيمة وتعزز المظهر وتتجاوز التوقعات. كل سيارة نحميها تعكس تفانينا في الجودة والدقة والحماية الدائمة لما هو أهم.',
    photos: [
      { src: '/images/facility/1.jpg', alt: 'شيفروليه كورفيت سوداء وحمراء من الأعلى', width: 1600, height: 1067 },
      {
        src: '/images/facility/2.jpg',
        alt: 'سيارة خارقة حمراء تحت عبارة Engineered to preserve',
        width: 1200,
        height: 800,
      },
      {
        src: '/images/facility/3.jpg',
        alt: 'سيارة SUV مرسوم على هيكلها خطوط ألواح فيلم حماية الطلاء',
        width: 1200,
        height: 800,
        comparison: {
          before: {
            src: '/images/facility/3.jpg',
            alt: 'السيارة نفسها قبل الحماية، بالأبيض والأسود',
            width: 1200,
            height: 800,
          },
          beforeEffect: 'grayscale',
          beforeLabel: 'قبل',
          afterLabel: 'بعد',
          handleLabel: 'اسحب للمقارنة بين قبل وبعد',
        },
      },
    ],
    stats: [],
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
