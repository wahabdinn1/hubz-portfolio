import type { Locale } from "../lib/locale";

export const SITE_META = {
  name: "Wahabdin Sangadji",
  email: "wahabdinn@gmail.com",
  githubUrl: "https://github.com/wahabdinn1",
  githubHandle: "@wahabdinn1",
  domain: "https://wahabdinn.my.id",
  domainLabel: "wahabdinn.my.id",
  appName: "Hubz Publisher",
} as const;

export type ProjectEntry = {
  name: string;
  summary: string;
  stack: string;
  href?: string;
  linkLabel?: string;
};

export type PlatformSpecRow = {
  platform: string;
  duration: string;
  delivery: string;
  scopes: string;
  optionalScopes?: string;
};

export type ExperienceEntry = {
  period: string;
  location: string;
  role: string;
  company: string;
  summary: string;
  tags: string[];
};

export type SiteContent = {
  meta: {
    homeTitle: string;
    homeDescription: string;
    worksTitle: string;
    worksDescription: string;
    productTitle: string;
    productDescription: string;
  };
  nav: {
    home: string;
    works: string;
    terms: string;
    privacy: string;
    emailAction: string;
    menuLabel: string;
    closeLabel: string;
    pagesHeading: string;
    legalHeading: string;
    contactHeading: string;
    menuOpen: string;
    menuClose: string;
    skipToContent: string;
    onThisPage: string;
    marqueeLabel: string;
  };
  hero: {
    roles: string;
    statement: string;
  };
  workSection: {
    heading: string;
    intro: string;
  };
  projects: ProjectEntry[];
  specSection: {
    heading: string;
    intro: string;
    columns: {
      platform: string;
      duration: string;
      delivery: string;
      scopes: string;
    };
    optionalLabel: string;
    legalNotePrefix: string;
    termsLabel: string;
    privacyLabel: string;
  };
  platformSpecs: PlatformSpecRow[];
  experienceSection: {
    heading: string;
    intro: string;
    currentLabel: string;
  };
  experience: ExperienceEntry[];
  practiceSection: {
    heading: string;
    leftHeading: string;
    leftBody: string;
    rightHeading: string;
    rightBody: string;
    stackLabel: string;
    stackList: string;
    githubTitle: string;
    githubCta: string;
  };
  worksPage: {
    backLabel: string;
    heading: string;
    subtitle: string;
    ctaHeading: string;
    ctaBody: string;
  };
  productPage: {
    backLabel: string;
    heading: string;
    subtitle: string;
    workflowHeading: string;
    workflowSteps: Array<{ step: string; title: string; detail: string }>;
    apiHeading: string;
    apiIntro: string;
    securityHeading: string;
    securityPoints: string[];
    legalHeading: string;
    legalIntro: string;
  };
  footer: {
    operatorNote: string;
    termsLabel: string;
    privacyLabel: string;
    githubLabel: string;
    backToTop: string;
  };
  notFound: {
    heading: string;
    body: string;
    homeCta: string;
    termsCta: string;
  };
};

export const SITE_CONTENT: Record<Locale, SiteContent> = {
  en: {
    meta: {
      homeTitle: "Wahabdin Sangadji",
      homeDescription:
        "Wahabdin Sangadji, Associate Partner Technology IAI, Admin, and Full-Stack Developer. Creator of Hubz Publisher and Hubz Video.",
      worksTitle: "Works",
      worksDescription:
        "Production systems built and maintained by Wahabdin Sangadji, including Hubz Publisher and Hubz Video.",
      productTitle: "Hubz Publisher",
      productDescription:
        "Self-hosted short-form video publishing studio for YouTube Shorts, Facebook Reels, Instagram Reels, and TikTok Inbox Drafts.",
    },
    nav: {
      home: "Home",
      works: "Works",
      terms: "Terms",
      privacy: "Privacy",
      emailAction: "Email",
      menuLabel: "Menu",
      closeLabel: "Close",
      pagesHeading: "Pages",
      legalHeading: "Legal",
      contactHeading: "Contact",
      menuOpen: "Open menu",
      menuClose: "Close menu",
      skipToContent: "Skip to main content",
      onThisPage: "On this page",
      marqueeLabel: "Platforms and stack",
    },
    hero: {
      roles: "Associate Partner Technology IAI, Admin, and Full-Stack Developer",
      statement:
        "Building dependable web systems, local automation tools, and short-form video publishing workflows.",
    },
    workSection: {
      heading: "Selected work",
      intro: "Two systems built and maintained for daily production.",
    },
    projects: [
      {
        name: "Hubz Publisher",
        summary:
          "Self-hosted publishing studio for batch-importing video kits, scheduling uploads to YouTube Shorts, Facebook Reels, Instagram Reels, and TikTok, posting optional first comments, and syncing cross-platform metrics in local SQLite.",
        stack: "Next.js 16, TypeScript, Prisma, SQLite WAL, FFmpeg, Cloudflare Quick Tunnel, OAuth 2.0, Multi-Platform Social APIs",
        href: "/works/hubz-publisher",
        linkLabel: "Read specification",
      },
      {
        name: "Hubz Video",
        summary:
          "Local short-form animation production pipeline combining Remotion, Three.js scenes, Whisper word-level subtitle synchronization, loudness QC, and platform-specific publishing kits.",
        stack: "Remotion, Three.js, Python, FFmpeg, Whisper",
      },
    ],
    specSection: {
      heading: "Hubz Publisher platform envelope",
      intro:
        "Exact duration caps, delivery paths, and official API scopes used when publishing from Hubz Publisher.",
      columns: {
        platform: "Platform",
        duration: "Duration",
        delivery: "Delivery mode",
        scopes: "API scopes",
      },
      optionalLabel: "Optional",
      legalNotePrefix: "Official review documents for Hubz Publisher:",
      termsLabel: "Terms of Service",
      privacyLabel: "Privacy Policy",
    },
    platformSpecs: [
      {
        platform: "YouTube Shorts",
        duration: "Up to 180 s",
        delivery: "Native publishAt via 2 MiB resumable upload",
        scopes: "youtube.upload, youtube.readonly",
        optionalScopes: "youtube.force-ssl",
      },
      {
        platform: "Facebook Reels",
        duration: "3 s to 90 s",
        delivery: "Native scheduled_publish_time (Page Video fallback over 90 s)",
        scopes: "pages_show_list, pages_read_engagement, pages_manage_posts",
        optionalScopes: "pages_manage_engagement",
      },
      {
        platform: "Instagram Reels",
        duration: "3 s to 15 m",
        delivery: "Local worker via HMAC-signed 1080x1920 tunnel or direct rupload",
        scopes: "instagram_basic, instagram_content_publish",
        optionalScopes: "instagram_manage_insights, instagram_manage_comments",
      },
      {
        platform: "TikTok",
        duration: "Creator-defined",
        delivery: "Inbox Draft upload via Content Posting API (assisted fallback)",
        scopes: "user.info.basic, video.upload",
      },
    ],
    experienceSection: {
      heading: "Experience",
      intro:
        "Operations, partner technology, KOL campaign management, and administration across agency and retail teams.",
      currentLabel: "Current",
    },
    experience: [
      {
        period: "Feb 2026 to Present",
        location: "Indonesia, Hybrid",
        role: "Administrator & Associate Partner Technology (IAI)",
        company: "WPP Media",
        summary:
          "Supporting partner technology operations, internal administration, and cross-market campaign workflow coordination.",
        tags: ["Partner Technology", "Administration", "Campaign Operations"],
      },
      {
        period: "Jun 2024 to Feb 2025",
        location: "Tangerang Selatan",
        role: "Head of Administration",
        company: "PT Inspirasi Bersama Indonesia",
        summary:
          "Standardized administrative SOPs across 2 airport retail stores, managed POS inventory tracking and monthly financial reports, and led market pricing analysis.",
        tags: ["Retail SOP", "POS & Reporting", "Pricing Analysis"],
      },
      {
        period: "Previous (from Jan 2023)",
        location: "Remote",
        role: "KOL Manager (Freelance)",
        company: "Bayem.sore (Instagram & TikTok)",
        summary:
          "Managed brand partnerships across FMCG, digital media, and financial services, covering content strategy, contract negotiation, production scheduling, and campaign performance analysis.",
        tags: ["KOL Strategy", "Contract Negotiation", "Campaign Analytics"],
      },
      {
        period: "Jun 2021 to Sep 2023",
        location: "Bogor",
        role: "Head of Administration",
        company: "CV Shine Management",
        summary:
          "Built administrative SOPs for 5+ corporate clients (+20% workflow efficiency), handled monthly bookkeeping, and coordinated social media campaigns with 25+ influencers (+15% engagement).",
        tags: ["+20% Efficiency", "25+ Influencers", "+15% Engagement"],
      },
      {
        period: "Feb 2016 to Sep 2020",
        location: "Tangerang Selatan",
        role: "Administrative Officer",
        company: "PT Dwi Bayu Lembayung Sentosa",
        summary:
          "Maintained legal property archives (PPJB, SHM, AJB) for 100+ properties, assisted 20+ clients weekly with verification and site coordination, and handled formal correspondence.",
        tags: ["100+ Properties", "Legal Archives", "Client Operations"],
      },
    ],
    practiceSection: {
      heading: "Practice and stack",
      leftHeading: "Roles",
      leftBody:
        "Working as Associate Partner Technology IAI, system administrator, and full-stack developer. Day-to-day focus covers web engineering, infrastructure reliability, and practical media tooling.",
      rightHeading: "Core tools",
      rightBody:
        "Production code stays small, typed, and self-hosted where privacy matters. Most projects run on TypeScript, React, Node.js, SQLite, and Cloudflare edge hosting.",
      stackLabel: "Stack",
      stackList: "TypeScript, Next.js, React, Node.js, SQLite, Prisma, FFmpeg, Cloudflare",
      githubTitle: "Dig into the code",
      githubCta: "Browse web builds, automation tools, and repositories on GitHub.",
    },
    worksPage: {
      backLabel: "Back to home",
      heading: "Works",
      subtitle:
        "Self-hosted web applications, automation tools, and short-form video pipelines built and operated by Wahabdin Sangadji.",
      ctaHeading: "Need technical collaboration?",
      ctaBody:
        "Reach out directly for web engineering, local automation tooling, or API integration inquiries.",
    },
    productPage: {
      backLabel: "Back to works",
      heading: "Hubz Publisher",
      subtitle:
        "A self-hosted desktop-local publishing studio operated by Wahabdin Sangadji for scheduling original short-form videos across YouTube, Facebook, Instagram, and TikTok.",
      workflowHeading: "Publishing workflow",
      workflowSteps: [
        {
          step: "01",
          title: "Import local kits",
          detail:
            "Scans rendered MP4 files, subtitles, 9:16 covers, and metadata.md files into local storage with SHA-256 deduplication.",
        },
        {
          step: "02",
          title: "Compose per platform",
          detail:
            "Assigns separate titles, descriptions, tags, and optional first comments for YouTube, Facebook, Instagram, and TikTok before scheduling in Asia/Jakarta time.",
        },
        {
          step: "03",
          title: "Authorized API upload",
          detail:
            "The local background worker executes resumable uploads using user-authorized OAuth tokens stored with AES-256-GCM encryption.",
        },
        {
          step: "04",
          title: "Sync status and metrics",
          detail:
            "Reconciles published status and fetches views, likes, comments, reach, saves, and YouTube retention metrics (average view duration and percentage) directly from official platform APIs.",
        },
      ],
      apiHeading: "Platform integrations and OAuth scopes",
      apiIntro:
        "Hubz Publisher requests only the official OAuth permissions required for the channels enabled by the user.",
      securityHeading: "Local security architecture",
      securityPoints: [
        "Dashboard binds strictly to 127.0.0.1 behind a password-protected HttpOnly session cookie.",
        "OAuth access and refresh tokens are encrypted at rest with AES-256-GCM inside local SQLite.",
        "Optional Instagram Full HD delivery exposes only HMAC-signed, expiring media URLs on an isolated port.",
        "No user videos, captions, or OAuth tokens are sent to third-party servers outside YouTube, Meta, and TikTok APIs.",
      ],
      legalHeading: "Terms and privacy",
      legalIntro:
        "Review the governing legal documents or contact Wahabdin Sangadji directly for API verification inquiries.",
    },
    footer: {
      operatorNote: "Operated by Wahabdin Sangadji at wahabdinn.my.id",
      termsLabel: "ToS",
      privacyLabel: "Privacy Policy",
      githubLabel: "GitHub",
      backToTop: "Top",
    },
    notFound: {
      heading: "Page not found",
      body: "The requested URL does not exist on wahabdinn.my.id. Go back to the overview or open the legal pages.",
      homeCta: "Back to overview",
      termsCta: "Terms of Service",
    },
  },
  id: {
    meta: {
      homeTitle: "Wahabdin Sangadji",
      homeDescription:
        "Wahabdin Sangadji, Associate Partner Technology IAI, Admin, dan Full-Stack Developer. Pembuat Hubz Publisher dan Hubz Video.",
      worksTitle: "Karya",
      worksDescription:
        "Sistem produksi yang dibangun dan dikelola oleh Wahabdin Sangadji, termasuk Hubz Publisher dan Hubz Video.",
      productTitle: "Hubz Publisher",
      productDescription:
        "Studio publikasi video pendek self-hosted untuk YouTube Shorts, Facebook Reels, Instagram Reels, dan TikTok Inbox Draft.",
    },
    nav: {
      home: "Beranda",
      works: "Karya",
      terms: "Ketentuan",
      privacy: "Privasi",
      emailAction: "Email",
      menuLabel: "Menu",
      closeLabel: "Tutup",
      pagesHeading: "Halaman",
      legalHeading: "Hukum",
      contactHeading: "Kontak",
      menuOpen: "Buka menu",
      menuClose: "Tutup menu",
      skipToContent: "Lompat ke konten utama",
      onThisPage: "Di halaman ini",
      marqueeLabel: "Platform dan stack",
    },
    hero: {
      roles: "Associate Partner Technology IAI, Admin, dan Full-Stack Developer",
      statement:
        "Membangun sistem web yang andal, otomasi lokal, dan alur publikasi video pendek lintas platform.",
    },
    workSection: {
      heading: "Karya pilihan",
      intro: "Dua sistem yang dibangun dan dipakai untuk produksi harian.",
    },
    projects: [
      {
        name: "Hubz Publisher",
        summary:
          "Studio publikasi self-hosted untuk impor batch kit video, penjadwalan ke YouTube Shorts, Facebook Reels, Instagram Reels, dan TikTok, komentar pertama otomatis, serta sinkronisasi analitik di SQLite lokal.",
        stack: "Next.js 16, TypeScript, Prisma, SQLite WAL, FFmpeg, Cloudflare Quick Tunnel, OAuth 2.0, Multi-Platform Social APIs",
        href: "/works/hubz-publisher",
        linkLabel: "Baca spesifikasi",
      },
      {
        name: "Hubz Video",
        summary:
          "Pipeline produksi animasi video pendek lokal yang menggabungkan Remotion, panggung Three.js, sinkronisasi subtitle Whisper per kata, QC loudness audio, dan kit publikasi lintas platform.",
        stack: "Remotion, Three.js, Python, FFmpeg, Whisper",
      },
    ],
    specSection: {
      heading: "Spesifikasi platform Hubz Publisher",
      intro:
        "Batas durasi, metode pengiriman, dan scope API resmi yang digunakan saat publikasi dari Hubz Publisher.",
      columns: {
        platform: "Platform",
        duration: "Durasi",
        delivery: "Metode kirim",
        scopes: "Scope API",
      },
      optionalLabel: "Opsional",
      legalNotePrefix: "Dokumen resmi peninjauan Hubz Publisher:",
      termsLabel: "Ketentuan Layanan",
      privacyLabel: "Kebijakan Privasi",
    },
    platformSpecs: [
      {
        platform: "YouTube Shorts",
        duration: "Hingga 180 dtk",
        delivery: "publishAt native via upload resumable 2 MiB",
        scopes: "youtube.upload, youtube.readonly",
        optionalScopes: "youtube.force-ssl",
      },
      {
        platform: "Facebook Reels",
        duration: "3 dtk hingga 90 dtk",
        delivery: "scheduled_publish_time native (fallback Page Video di atas 90 dtk)",
        scopes: "pages_show_list, pages_read_engagement, pages_manage_posts",
        optionalScopes: "pages_manage_engagement",
      },
      {
        platform: "Instagram Reels",
        duration: "3 dtk hingga 15 mnt",
        delivery: "Worker lokal via tunnel 1080x1920 bertanda tangan HMAC atau rupload",
        scopes: "instagram_basic, instagram_content_publish",
        optionalScopes: "instagram_manage_insights, instagram_manage_comments",
      },
      {
        platform: "TikTok",
        duration: "Sesuai kreator",
        delivery: "Upload Inbox Draft via Content Posting API (atau fallback manual)",
        scopes: "user.info.basic, video.upload",
      },
    ],
    experienceSection: {
      heading: "Pengalaman",
      intro:
        "Operasional, partner technology, manajemen kampanye KOL, dan administrasi di lingkungan agensi serta ritel.",
      currentLabel: "Saat ini",
    },
    experience: [
      {
        period: "Feb 2026 hingga sekarang",
        location: "Indonesia, Hybrid",
        role: "Administrator & Associate Partner Technology (IAI)",
        company: "WPP Media",
        summary:
          "Menangani operasional partner technology, administrasi internal, serta koordinasi alur kerja kampanye lintas pasar.",
        tags: ["Partner Technology", "Administrasi", "Operasional Kampanye"],
      },
      {
        period: "Jun 2024 hingga Feb 2025",
        location: "Tangerang Selatan",
        role: "Head of Administration",
        company: "PT Inspirasi Bersama Indonesia",
        summary:
          "Menyusun SOP administrasi terstandarisasi untuk 2 toko area bandara, mengelola sistem POS stok dan laporan keuangan bulanan, serta memimpin analisis penetapan harga.",
        tags: ["SOP Ritel", "POS & Laporan", "Analisis Harga"],
      },
      {
        period: "Sebelumnya (mulai Jan 2023)",
        location: "Remote",
        role: "KOL Manager (Freelance)",
        company: "Bayem.sore (Instagram & TikTok)",
        summary:
          "Mengelola kerja sama brand di sektor FMCG, media digital, dan layanan keuangan, mulai dari strategi konten, negosiasi kontrak, penjadwalan produksi, hingga evaluasi performa kampanye.",
        tags: ["Strategi KOL", "Negosiasi Kontrak", "Analitik Kampanye"],
      },
      {
        period: "Jun 2021 hingga Sep 2023",
        location: "Bogor",
        role: "Head of Administration",
        company: "CV Shine Management",
        summary:
          "Mengembangkan SOP administrasi untuk 5+ klien korporat (efisiensi kerja naik 20%), mengelola pembukuan bulanan, dan mengoordinasikan kampanye bersama 25+ influencer (engagement naik 15%).",
        tags: ["+20% Efisiensi", "25+ Influencer", "+15% Engagement"],
      },
      {
        period: "Feb 2016 hingga Sep 2020",
        location: "Tangerang Selatan",
        role: "Administrative Officer",
        company: "PT Dwi Bayu Lembayung Sentosa",
        summary:
          "Mengelola arsip dokumen legal (PPJB, SHM, AJB) untuk 100+ properti, melayani 20+ klien per minggu untuk verifikasi dokumen dan survei, serta mengoordinasikan korespondensi resmi.",
        tags: ["100+ Properti", "Arsip Legal", "Layanan Klien"],
      },
    ],
    practiceSection: {
      heading: "Peran dan teknologi",
      leftHeading: "Peran",
      leftBody:
        "Berperan sebagai Associate Partner Technology IAI, administrator sistem, dan full-stack developer. Fokus harian mencakup pengembangan web, keandalan infrastruktur, dan perangkat otomasi media.",
      rightHeading: "Perangkat utama",
      rightBody:
        "Kode produksi dijaga ringkas, bertipe ketat, dan berjalan lokal saat privasi menjadi prioritas. Sebagian besar proyek memakai TypeScript, React, Node.js, SQLite, dan Cloudflare.",
      stackLabel: "Stack",
      stackList: "TypeScript, Next.js, React, Node.js, SQLite, Prisma, FFmpeg, Cloudflare",
      githubTitle: "Intip kode & proyek",
      githubCta: "Jelajahi proyek web, alat otomasi, dan repositori di GitHub.",
    },
    worksPage: {
      backLabel: "Kembali ke beranda",
      heading: "Karya",
      subtitle:
        "Aplikasi web self-hosted, alat otomasi, dan pipeline video pendek yang dibangun dan dikelola oleh Wahabdin Sangadji.",
      ctaHeading: "Butuh kolaborasi teknis?",
      ctaBody:
        "Hubungi langsung untuk kebutuhan pengembangan web, otomasi lokal, atau integrasi API.",
    },
    productPage: {
      backLabel: "Kembali ke karya",
      heading: "Hubz Publisher",
      subtitle:
        "Studio publikasi lokal self-hosted yang dioperasikan Wahabdin Sangadji untuk menjadwalkan video pendek orisinal ke YouTube, Facebook, Instagram, dan TikTok.",
      workflowHeading: "Alur publikasi",
      workflowSteps: [
        {
          step: "01",
          title: "Impor kit lokal",
          detail:
            "Memindai MP4 hasil render, subtitle, sampul 9:16, dan metadata.md ke penyimpanan lokal dengan deduplikasi SHA-256.",
        },
        {
          step: "02",
          title: "Susun metadata per platform",
          detail:
            "Mengatur judul, deskripsi, tag, dan komentar pertama opsional secara terpisah untuk YouTube, Facebook, Instagram, dan TikTok dalam jadwal WIB.",
        },
        {
          step: "03",
          title: "Upload API terotorisasi",
          detail:
            "Worker latar belakang menjalankan upload resumable menggunakan token OAuth milik pengguna yang terenkripsi AES-256-GCM.",
        },
        {
          step: "04",
          title: "Sinkronisasi status dan metrik",
          detail:
            "Menyelaraskan status terbit dan menarik angka tayangan, suka, komentar, jangkauan, serta simpan langsung dari API resmi.",
        },
      ],
      apiHeading: "Integrasi platform dan scope OAuth",
      apiIntro:
        "Hubz Publisher hanya meminta izin OAuth resmi yang diperlukan untuk kanal yang diaktifkan pengguna.",
      securityHeading: "Arsitektur keamanan lokal",
      securityPoints: [
        "Dasbor hanya berjalan di 127.0.0.1 di balik sesi cookie HttpOnly berpassword.",
        "Token akses dan refresh OAuth dienkripsi AES-256-GCM di SQLite lokal.",
        "Mode Full HD Instagram opsional hanya membuka URL media bertanda tangan HMAC dengan masa berlaku terbatas pada port terisolasi.",
        "Tidak ada video, caption, atau token OAuth yang dikirim ke server pihak ketiga di luar API resmi YouTube, Meta, dan TikTok.",
      ],
      legalHeading: "Ketentuan dan privasi",
      legalIntro:
        "Tinjau dokumen hukum resmi atau hubungi Wahabdin Sangadji langsung untuk keperluan verifikasi API.",
    },
    footer: {
      operatorNote: "Dioperasikan oleh Wahabdin Sangadji di wahabdinn.my.id",
      termsLabel: "ToS",
      privacyLabel: "Kebijakan Privasi",
      githubLabel: "GitHub",
      backToTop: "Atas",
    },
    notFound: {
      heading: "Halaman tidak ditemukan",
      body: "URL yang diminta tidak tersedia di wahabdinn.my.id. Kembali ke beranda atau buka halaman dokumen hukum.",
      homeCta: "Kembali ke beranda",
      termsCta: "Ketentuan Layanan",
    },
  },
};
