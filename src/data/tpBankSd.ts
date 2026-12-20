import type { MataPelajaran, TujuanPembelajaran } from '../types/erapor';

/**
 * Bank Referensi Tujuan Pembelajaran (TP) Kurikulum Merdeka SD (Kelas 1–6)
 * Mengacu pada Capaian Pembelajaran (CP) BSKAP No. 032/H/KR/2024 & praktik baik
 * e-Rapor SD untuk 9 mata pelajaran SD.
 *
 * Setiap mapel & tingkat memiliki beberapa referensi TP siap pakai.
 * Saat inisialisasi awal, 3 TP pertama ditandai aktif (dicentang) agar langsung
 * tampil di Input Nilai Rapor, sedangkan TP lainnya dapat dicentang kapan saja
 * di menu Data Tujuan Pembelajaran (TP).
 */
export const TP_BANK_SD: Record<string, Record<number, string[]>> = {
  // 1. Pendidikan Agama Islam dan Budi Pekerti
  PAI: {
    1: [
      'mengenal huruf hijaiah, harakat dasar, dan melafalkan QS. Al-Fatihah dengan benar',
      'memahami enam Rukun Iman sebagai dasar keimanan seorang muslim',
      'melafalkan kalimat basmalah dan hamdalah dalam mengawali serta mengakhiri aktivitas harian',
      'membiasakan perilaku bersyukur, berterima kasih, dan santun kepada orang tua dan guru',
      'memahami lima Rukun Islam melalui kegiatan membaca dan bercerita',
      'mengenal kisah keteladanan Nabi Adam a.s., Nabi Idris a.s., dan Nabi Nuh a.s.',
      'mempraktikkan tata cara bersuci (istinja dan berwudu) secara urut dan benar',
      'menghafal doa sebelum dan sesudah makan serta doa untuk kedua orang tua',
    ],
    2: [
      'membaca dan memahami pesan pokok QS. An-Nas dan QS. Al-Falaq dengan tartil',
      'mengenal Asmaulhusna Al-Hafiz, Al-Wali, Al-Alim, dan Al-Khabir dalam kehidupan sehari-hari',
      'mempraktikkan tata cara azan, iqamah, dan salat fardu dengan gerakan serta bacaan benar',
      'membiasakan sikap kasih sayang, empati, jujur, dan berkata lembut kepada sesama',
      'memahami tata cara bertayamum sebagai keringanan dalam bersuci',
      'meneladani kisah Nabi Nuh a.s. dan Nabi Ibrahim a.s. tentang kesabaran dan ketaatan',
      'menghafal doa sebelum belajar, masuk rumah, dan keluar rumah',
      'menunjukkan sikap hidup bersih, rapi, dan teratur sebagai cerminan iman',
    ],
    3: [
      'membaca dan memahami pesan pokok QS. Al-Alaq ayat 1–5 tentang pentingnya belajar',
      'memahami sifat wajib, mustahil, dan jaiz bagi Allah SWT secara sederhana',
      'memahami ketentuan puasa Ramadan, syarat sah, dan hikmah melaksanakannya',
      'membiasakan perilaku berbakti kepada orang tua, guru, dan menghormati orang lebih tua',
      'mempraktikkan salat rawatib sebagai penyempurna salat fardu',
      'mengenal kisah masa kanak-kanak dan keteladanan Nabi Muhammad SAW (Al-Amin)',
      'membaca dan memahami pesan pokok QS. Al-Asr tentang menghargai waktu',
      'meneladani sikap amanah dan saling tolong-menolong di lingkungan sekolah dan rumah',
    ],
    4: [
      'membaca dan memahami pesan pokok QS. Al-Hujurat ayat 13 tentang keragaman manusia',
      'meneladani Asmaulhusna Al-Malik, Al-Aziz, Al-Quddus, As-Salam, dan Al-Mumin',
      'memahami tanda-tanda usia balig beserta kewajiban ibadah dan menjaga kebersihan diri',
      'menghargai keragaman agama, suku, dan budaya dalam semangat toleransi dan saling menghormati',
      'memahami kisah hijrah Nabi Muhammad SAW ke Madinah serta semangat persaudaraan',
      'memahami makna beriman kepada rasul-rasul Allah dan meneladani sifat sidiq, amanah, tablig, fatanah',
      'mempraktikkan salat Jumat, salat dhuha, dan salat tahajud dengan benar',
      'membiasakan mengucapkan salam, menolong sesama, dan berperilaku munafik dijauhi',
    ],
    5: [
      'membaca dan memahami pesan pokok QS. Al-Maun tentang kepedulian terhadap anak yatim dan kaum dhuafa',
      'meneladani Asmaulhusna Al-Qawiyyu, Al-Qayyum, Al-Muhyi, Al-Mumit, dan Al-Baits',
      'memahami ketentuan zakat fitrah, zakat mal, infak, sedekah, dan hadiah',
      'menerapkan sikap saling menghargai, bermusyawarah, dan toleransi di tengah perbedaan',
      'memahami hikmah ibadah haji dan kurban dalam kehidupan bermasyarakat',
      'menganalisis kisah keteladanan Nabi Muhammad SAW pada peristiwa Fathu Makkah dan Haji Wada',
      'memahami makna iman kepada hari akhir dan mendorong perilaku beramal saleh',
      'membiasakan hidup sederhana, jujur, dan menjaga persaudaraan (ukhuwah)',
    ],
    6: [
      'membaca dan memahami pesan pokok QS. Ad-Duha dan QS. Al-A’la dengan tartil',
      'memahami makna Asmaulhusna Al-Gaffar, Al-Afuw, Al-Wahid, dan As-Samad',
      'memahami ketentuan makanan dan minuman halal serta haram dalam kehidupan sehari-hari',
      'menerapkan sikap tabayyun, pemaaf, dan peduli terhadap lingkungan sekitar',
      'memahami makna iman kepada qada dan qadar serta menerapkannya dalam sikap ikhtiar dan tawakal',
      'memahami ketentuan salat sunah rawatib, idulfitri, dan iduladha',
      'meneladani jasa dan kepribadian Khulafaurasyidin (Abu Bakar, Umar, Utsman, dan Ali)',
      'memahami tata cara mengurus dan menyalurkan sedekah serta wakaf sederhana',
    ],
  },

  // 2. Pendidikan Pancasila
  PP: {
    1: [
      'mengenal lambang negara Garuda Pancasila, bendera Merah Putih, dan lagu kebangsaan Indonesia Raya',
      'menyebutkan simbol dan bunyi lima sila Pancasila secara runtut',
      'mengenal dan mematuhi aturan sederhana di rumah serta di lingkungan sekolah',
      'mengenal identitas diri, anggota keluarga, dan menghargai perbedaan fisik serta kesukaan teman',
      'menunjukkan sikap santun, berbagi, dan bekerja sama dengan anggota keluarga dan teman',
      'mengenal bagian-bagian lingkungan tempat tinggal dan cara menjaga kebersihannya',
      'membiasakan sikap tertib saat mengikuti upacara bendera dan antre di sekolah',
      'menjelaskan contoh perilaku baik sesuai sila Pancasila dalam keseharian',
    ],
    2: [
      'menghubungkan simbol sila Pancasila dengan contoh perilaku sederhana di rumah dan sekolah',
      'menjelaskan manfaat mematuhi aturan serta akibat tidak mematuhi aturan di rumah dan sekolah',
      'mengenal keberagaman hobi, agama, suku, dan bahasa teman dengan sikap saling menghormati',
      'menunjukkan sikap gotong royong dan tolong-menolong dalam menjaga lingkungan sekolah',
      'menceritakan identitas diri, keluarga, serta peran setiap anggota keluarga',
      'mengenal berbagai jenis lingkungan alam dan buatan di sekitar rumah dan sekolah',
      'mempraktikkan cara menyampaikan pendapat secara santun di depan kelas',
      'menunjukkan perilaku jujur, bertanggung jawab, dan disiplin dalam melaksanakan tugas',
    ],
    3: [
      'mengidentifikasi makna sila-sila Pancasila dan penerapannya di lingkungan keluarga serta sekolah',
      'membedakan hak dan kewajiban sebagai anak di rumah dan sebagai peserta didik di sekolah',
      'mengenal keberagaman suku bangsa, bahasa, pakaian adat, dan rumah adat di lingkungan sekitar',
      'menunjukkan sikap kompak, kerja sama, dan toleransi dalam menjaga persatuan di kelas',
      'mengenal bentuk aturan tertulis dan tidak tertulis di lingkungan sekolah serta masyarakat',
      'mengenal denah lingkungan sekitar tempat tinggal, RT/RW, dan kelurahan/desa',
      'mempraktikkan musyawarah sederhana dalam mengambil keputusan bersama di kelas',
      'menceritakan tokoh pahlawan nasional atau lokal yang meneladani nilai Pancasila',
    ],
    4: [
      'menerapkan nilai-nilai sila Pancasila dalam kehidupan bermasyarakat di lingkungan sekitar',
      'memahami bentuk norma, aturan, hak, dan kewajiban sebagai warga sekolah dan masyarakat',
      'mengidentifikasi kekayaan budaya daerah dan nasional dalam semangat Bhinneka Tunggal Ika',
      'mempraktikkan musyawarah untuk mufakat serta menghargai hasil keputusan bersama',
      'mengenal perangkat pemerintahan tingkat desa/kelurahan dan kecamatan di daerahnya',
      'menunjukkan sikap menjaga keutuhan dan kebersihan lingkungan sebagai wujud cinta tanah air',
      'menganalisis contoh pelanggaran aturan sederhana dan solusi yang bertanggung jawab',
      'menghargai perbedaan suku, agama, ras, dan antargolongan dalam pergaulan sehari-hari',
    ],
    5: [
      'memahami kedudukan Pancasila sebagai dasar negara, pandangan hidup, dan ideologi bangsa',
      'menganalisis contoh penerapan nilai-nilai Pancasila dalam kehidupan bernegara dan bermasyarakat',
      'memahami macam-macam norma (agama, kesusilaan, kesopanan, hukum) beserta sanksinya',
      'menjaga persatuan dan kesatuan di tengah keragaman budaya nasional dalam bingkai Bhinneka Tunggal Ika',
      'memahami sejarah perumusan Pancasila dan semangat gotong royong para pendiri bangsa',
      'menunjukkan perilaku patuh hukum dan tata tertib lalu lintas di lingkungan sekitar',
      'memahami peran dan fungsi lembaga pemerintahan di tingkat kabupaten/kota serta provinsi',
      'mempraktikkan penyelesaian konflik sederhana secara damai dan demokratis',
    ],
    6: [
      'menghubungkan keterkaitan antarsila Pancasila sebagai satu kesatuan nilai yang utuh',
      'melaksanakan hak, kewajiban, dan tanggung jawab sebagai warga negara yang taat hukum',
      'mengidentifikasi bentuk keragaman budaya Indonesia dan upaya pelestariannya',
      'memahami sistem pemerintahan Indonesia serta semangat bela negara dalam menjaga NKRI',
      'menerapkan sikap musyawarah, demokrasi, dan keadilan sosial dalam kehidupan sehari-hari',
      'menganalisis tantangan persatuan di era digital serta cara menyaring informasi hoaks',
      'menjelaskan makna Sumpah Pemuda dan Proklamasi Kemerdekaan bagi persatuan bangsa',
      'mempraktikkan aksi nyata gotong royong dan kepedulian sosial di lingkungan sekolah dan sekitar',
    ],
  },

  // 3. Bahasa Indonesia
  BIN: {
    1: [
      'menyimak dan memahami pesan lisan sederhana dari cerita atau instruksi guru',
      'membaca suku kata dan kata-kata sederhana berpola konsonan-vokal secara lancar',
      'menulis huruf tegak, suku kata, dan kata sederhana tentang diri serta lingkungan sekitar',
      'berbicara dengan santun untuk memperkenalkan diri dan menceritakan pengalaman sederhana',
      'mengenali tanda titik dan tanda tanya pada kalimat sederhana yang dibaca',
      'mengidentifikasi tokoh dan peristiwa sederhana dari buku cerita bergambar yang dibacakan',
      'menunjukkan sikap duduk, memegang pensil, dan jarak mata yang benar saat membaca dan menulis',
      'menggunakan kosakata baru tentang keluarga, tubuh, dan benda di sekitar dengan tepat',
    ],
    2: [
      'memahami isi dan pesan moral dari cerita fabel atau teks narasi pendek yang disimak',
      'membaca nyaring kalimat dan paragraf pendek dengan lafal serta intonasi yang tepat',
      'menulis kalimat sederhana menggunakan huruf kapital dan tanda baca titik serta tanda tanya',
      'menceritakan kembali isi bacaan atau pengalaman pribadi secara runtut dan santun',
      'membedakan kata tanya (apa, siapa, di mana, kapan, mengapa, bagaimana) dalam kalimat',
      'mengidentifikasi perasaan tokoh dan penyebab peristiwa dalam cerita anak',
      'menyusun kalimat aktif dan sederhana dengan struktur subjek, predikat, dan objek',
      'menulis teks pendek tentang kegiatan sehari-hari atau benda kesayangan',
    ],
    3: [
      'mengidentifikasi ide pokok dan informasi penting dari teks lisan serta audiovisual',
      'membaca fasih teks narasi dan informatif dengan lafal, intonasi, dan ekspresi yang tepat',
      'menulis paragraf sederhana dengan memperhatikan huruf kapital, ejaan, dan tanda baca',
      'mengungkapkan pendapat dan menceritakan kembali isi cerita dengan bahasa yang komunikatif',
      'memahami makna kosakata baru, sinonim, dan antonim dari konteks kalimat bacaan',
      'menggunakan kalimat efektif dan kalimat majemuk setara dalam tulisan sederhana',
      'menulis teks petunjuk penggunaan benda atau langkah melakukan kegiatan secara urut',
      'memahami pesan yang terkandung dalam puisi anak dan pantun sederhana',
    ],
    4: [
      'memahami ide pokok dan ide pendukung pada teks informatif maupun teks narasi',
      'menulis kalimat efektif dengan struktur SPOK serta penggunaan tanda baca yang tepat',
      'membedakan kalimat transitif dan intransitif serta penggunaan awalan me- dan ber-',
      'menyampaikan hasil diskusi, wawancara sederhana, atau cerita secara runtut di depan kelas',
      'memahami informasi dari teks visual, infografis, dan peta pikiran sederhana',
      'menulis teks narasi, deskripsi, atau surat pribadi dengan alur yang jelas',
      'mengidentifikasi majas personifikasi dan metafora sederhana dalam bacaan',
      'meringkas isi bacaan nonfiksi dengan menggunakan bahasa sendiri yang mudah dipahami',
    ],
    5: [
      'menganalisis informasi faktual dan ide pokok dari berbagai teks nonfiksi maupun fiksi',
      'menyusun teks eksplanasi, laporan pengamatan, dan ringkasan bacaan secara runtut',
      'membedakan kalimat fakta dan opini serta memahami penggunaan kalimat langsung dan tidak langsung',
      'menyampaikan tanggapan, argumen, atau presentasi lisan dengan bahasa baku dan santun',
      'menggunakan imbuhan, kata hubung (konjungsi), serta ejaan bahasa Indonesia dengan tepat',
      'mengidentifikasi unsur intrinsik cerita (tokoh, watak, latar, alur, amanat)',
      'menulis teks persuasi sederhana atau poster bertema lingkungan dan kesehatan',
      'memahami isi dan makna tersirat dari pantun serta puisi bebas',
    ],
    6: [
      'menganalisis dan mengevaluasi informasi penting dari teks fiksi, nonfiksi, dan ilmiah populer',
      'menulis teks laporan hasil pengamatan, teks eksplanasi, dan teks pidato sederhana secara terstruktur',
      'menyampaikan pendapat kritis dan berdiskusi secara aktif dengan argumen yang logis',
      'menggunakan kaidah kebahasaan, kalimat efektif, serta tanda baca sesuai EYD secara konsisten',
      'mengisi formulir resmi sederhana dan menulis surat resmi maupun surat pribadi dengan benar',
      'membandingkan informasi dari dua teks berbeda dan menarik simpulan secara tepat',
      'mengapresiasi karya sastra anak berupa cerpen, legenda, atau puisi melalui ulasan sederhana',
      'menyajikan proyek literasi berupa ringkasan atau resensi buku secara lisan dan tulis',
    ],
  },

  // 4. Matematika
  MTK: {
    1: [
      'membilang, membaca, menulis, dan membandingkan bilangan cacah sampai 20 dengan tepat',
      'melakukan penjumlahan dan pengurangan bilangan cacah sampai 20 dalam konteks sehari-hari',
      'mengenal bangun datar sederhana (segitiga, persegi, persegi panjang, lingkaran) di sekitar',
      'membandingkan panjang, tinggi, dan berat benda menggunakan satuan tidak baku',
      'mengurutkan bilangan dari terkecil ke terbesar atau sebaliknya sampai 50',
      'mengenal dan melanjutkan pola gambar atau benda sederhana secara berulang',
      'mengelompokkan dan menghitung banyak benda menggunakan tabel turus atau gambar sederhana',
      'mengenal nilai mata uang rupiah dan mengurutkan harga benda sederhana',
    ],
    2: [
      'membaca, menulis, mengurutkan, dan menentukan nilai tempat bilangan cacah sampai 100',
      'melakukan penjumlahan dan pengurangan bilangan cacah sampai 100 dengan benar',
      'mengenal konsep dasar perkalian sebagai penjumlahan berulang dan pembagian sederhana',
      'mengukur panjang dan berat benda menggunakan satuan baku sederhana (cm, m, kg, g)',
      'mengenal waktu pada jam analog (tepat jam dan setengah jam) serta nama hari dan bulan',
      'mengidentifikasi sifat sederhana bangun datar dan bangun ruang di lingkungan sekitar',
      'mengenal pecahan setengah, sepertiga, dan seperempat sebagai bagian dari keseluruhan',
      'membaca dan menyajikan data sederhana dalam bentuk daftar atau piktogram',
    ],
    3: [
      'membaca, menulis, membandingkan, dan menentukan nilai tempat bilangan cacah sampai 1.000',
      'melakukan operasi hitung penjumlahan, pengurangan, perkalian, dan pembagian bilangan cacah',
      'memahami konsep pecahan sederhana dan membandingkan pecahan berpenyebut sama',
      'mengukur panjang, berat, dan durasi waktu menggunakan satuan baku yang sesuai',
      'mengenali ciri-ciri dan menghitung keliling bangun datar persegi dan persegi panjang',
      'mengidentifikasi pola bilangan sederhana yang membesar atau mengecil',
      'menyajikan dan menafsirkan data hasil pengukuran dalam tabel frekuensi dan diagram gambar',
      'menyelesaikan masalah sehari-hari yang berkaitan dengan uang dan transaksi belanja',
    ],
    4: [
      'melakukan operasi hitung bilangan cacah sampai 10.000 serta memahami faktor dan kelipatan',
      'memahami pecahan senilai, menyederhanakan, dan membandingkan berbagai bentuk pecahan',
      'mengukur dan menghitung luas serta keliling bangun datar persegi, persegi panjang, dan segitiga',
      'mengenal satuan volume dan berat serta mengonversi satuan baku yang sering digunakan',
      'mengidentifikasi sudut (lancip, siku-siku, tumpul) dan sifat garis sejajar maupun berpotongan',
      'menganalisis pola gambar dan pola bilangan untuk menentukan suku berikutnya',
      'menyajikan dan membaca data dalam bentuk tabel, piktogram, dan diagram batang',
      'menyelesaikan soal cerita kontekstual yang melibatkan operasi hitung campuran dan pecahan',
    ],
    5: [
      'menguasai operasi hitung bilangan cacah sampai 100.000 serta penentuan KPK dan FPB',
      'melakukan penjumlahan, pengurangan, perkalian, dan pembagian pecahan serta desimal',
      'menghitung keliling, luas gabungan bangun datar, serta sifat bangun ruang kubus dan balok',
      'mengukur dan menghitung besar sudut menggunakan busur derajat secara tepat',
      'memahami konsep rasio, skala sederhana, dan perbandingan dua besaran',
      'menghitung volume kubus dan balok menggunakan satuan baku maupun kubus satuan',
      'menganalisis data dalam bentuk tabel, diagram batang, dan diagram garis sederhana',
      'menyelesaikan masalah kehidupan sehari-hari terkait kecepatan, jarak, dan waktu',
    ],
    6: [
      'melakukan operasi hitung campuran bilangan cacah, pecahan, desimal, dan persen secara akurat',
      'memahami konsep rasio, proporsi, serta menghitung diskon dan bunga sederhana kontekstual',
      'menghitung keliling dan luas lingkaran serta luas permukaan dan volume bangun ruang gabungan',
      'mengenal bidang koordinat Kartesius sederhana dan sifat simetri serta bangun ruang',
      'menentukan ukuran pemusatan data berupa rata-rata (mean), median, dan modus',
      'membaca, menganalisis, dan menafsirkan data dari diagram lingkaran, batang, dan garis',
      'memahami peluang kejadian sederhana (pasti, mungkin, tidak mungkin) dalam kehidupan sehari-hari',
      'memecahkan masalah penalaran matematis yang melibatkan beberapa konsep sekaligus',
    ],
  },

  // 5. Ilmu Pengetahuan Alam dan Sosial (IPAS) — Fase B & C (Kelas 3–6)
  IPAS: {
    1: [
      'mengenal bagian-bagian tubuh manusia beserta pancaindra dan cara merawatnya',
      'mengidentifikasi makhluk hidup dan benda tak hidup di lingkungan sekitar rumah dan sekolah',
      'mengenal kebutuhan dasar makhluk hidup dan kebiasaan hidup bersih sehat',
      'mengenal anggota keluarga, rumah, dan lingkungan sekitar tempat tinggal',
    ],
    2: [
      'mengenal siklus pertumbuhan sederhana hewan dan tumbuhan di sekitar',
      'mengamati perubahan cuaca sehari-hari dan pengaruhnya terhadap kegiatan manusia',
      'mengidentifikasi jenis benda berdasarkan wujud padat dan cair di sekitar rumah',
      'mengenal arah mata angin sederhana dan peran warga di lingkungan sekitar',
    ],
    3: [
      'mengidentifikasi bagian tubuh hewan dan tumbuhan beserta fungsinya bagi kelangsungan hidup',
      'memahami siklus hidup makhluk hidup dan cara melestarikan flora serta fauna di sekitar',
      'mengenal wujud zat (padat, cair, gas) serta perubahan wujud benda akibat panas atau dingin',
      'memahami macam-macam bentuk energi, sumber energi, dan cara menghemat energi di rumah',
      'mengenal arah mata angin, denah, dan karakteristik bentang alam di lingkungan tempat tinggal',
      'memahami peran, tugas, dan interaksi sosial dalam keluarga serta masyarakat sekitar',
      'mengenal tradisi, kearifan lokal, dan sejarah singkat daerah tempat tinggal',
      'menjelaskan hubungan antara kegiatan ekonomi penduduk dengan kondisi geografis sekitar',
    ],
    4: [
      'menganalisis bagian tubuh tumbuhan serta proses fotosintesis bagi kehidupan di bumi',
      'menjelaskan wujud zat, perubahannya, serta pemanfaatan gaya (otot, gravitasi, magnet, gesek)',
      'memahami perubahan bentuk energi dan pemanfaatan sumber energi alternatif ramah lingkungan',
      'mengenal ragam bentang alam, iklim, dan kekayaan budaya provinsi tempat tinggal',
      'memahami fungsi dan nilai uang dalam kegiatan ekonomi serta kebutuhan manusia sehari-hari',
      'mengenal peta daerah, batas wilayah, dan kerajaan-kerajaan bersejarah di Indonesia',
      'menganalisis hubungan sebab akibat dari pelestarian lingkungan terhadap kesejahteraan masyarakat',
      'menyajikan hasil pengamatan ilmiah sederhana secara lisan maupun tertulis',
    ],
    5: [
      'menganalisis sistem pernapasan, pencernaan manusia, dan cara menjaga kesehatannya',
      'memahami rantai makanan, jaring-jaring makanan, dan keseimbangan ekosistem',
      'menjelaskan sifat-sifat cahaya, bunyi, serta cara kerja indra penglihatan dan pendengaran',
      'memahami sifat magnet, rangkaian listrik sederhana, dan teknologi dalam kehidupan sehari-hari',
      'menganalisis letak geografis Indonesia sebagai negara maritim dan agraris beserta dampaknya',
      'memahami struktur lapisan bumi, siklus air, dan upaya penanggulangan bencana alam',
      'mengenal berbagai jenis usaha ekonomi masyarakat serta keragaman budaya nasional',
      'menceritakan perjuangan daerah dalam mempertahankan kemerdekaan dan menjaga warisan budaya',
    ],
    6: [
      'menganalisis sistem gerak, peredaran darah, dan sistem saraf manusia serta pencegahannya',
      'memahami perkembangbiakan makhluk hidup dan adaptasi terhadap lingkungan',
      'menjelaskan energi listrik, penghematan energi, dan prinsip kerja energi terbarukan',
      'memahami rotasi dan revolusi bumi, bulan, serta susunan tata surya beserta akibatnya',
      'menganalisis sejarah kedatangan bangsa asing dan perjuangan kemerdekaan Indonesia',
      'mengenal kondisi geografis, kerja sama negara-negara ASEAN, dan benua di dunia',
      'memahami dampak globalisasi, teknologi informasi, dan upaya menjaga jati diri bangsa',
      'merancang dan melaporkan proyek sederhana tentang kepedulian lingkungan atau mitigasi perubahan iklim',
    ],
  },

  // 6. Pendidikan Jasmani, Olahraga, dan Kesehatan (PJOK)
  PJOK: {
    1: [
      'mempraktikkan gerak dasar lokomotor (berjalan, berlari, melompat) dengan sikap tubuh benar',
      'mempraktikkan gerak dasar nonlokomotor (membungkuk, memutar, mengayun) secara seimbang',
      'mempraktikkan gerak dasar manipulatif (melempar, menangkap, menendang bola) secara sederhana',
      'menunjukkan kebiasaan menjaga kebersihan tubuh, kuku, gigi, dan pakaian sehari-hari',
      'mengikuti gerak berirama sederhana dengan penuh semangat dan percaya diri',
      'mengenal bagian tubuh pribadi yang boleh dan tidak boleh disentuh orang lain',
      'memahami pentingnya pemanasan sebelum berolahraga dan istirahat yang cukup',
      'menunjukkan sikap sportif, jujur, dan mematuhi aturan permainan bersama teman',
    ],
    2: [
      'mempraktikkan variasi gerak dasar lokomotor dalam permainan sederhana secara terkoordinasi',
      'mempraktikkan variasi gerak nonlokomotor untuk melatih keseimbangan dan kelenturan tubuh',
      'mempraktikkan variasi gerak manipulatif melempar, menangkap, dan memukul bola kecil',
      'mempraktikkan gerakan senam lantai sederhana seperti berguling ke samping dan sikap pesawat terbang',
      'memahami manfaat menjaga kebersihan lingkungan rumah, kelas, dan halaman sekolah',
      'melakukan aktivitas gerak berirama dengan menyesuaikan tempo lagu dan langkah kaki',
      'mengenal makanan bergizi seimbang dan pentingnya minum air putih yang cukup',
      'menunjukkan sikap kerja sama, saling menghargai, dan sportivitas dalam permainan beregu',
    ],
    3: [
      'mempraktikkan kombinasi gerak lokomotor, nonlokomotor, dan manipulatif dalam permainan bola mini',
      'mempraktikkan latihan kebugaran jasmani sederhana untuk melatih kekuatan, kecepatan, dan kelenturan',
      'mempraktikkan aktivitas senam lantai sederhana (keseimbangan, guling depan dengan bantuan)',
      'memahami pentingnya waktu tidur, istirahat, dan waktu luang sehat bagi pertumbuhan tubuh',
      'mempraktikkan gerak dasar atletik seperti lari jarak pendek, lompat, dan lempar sasaran',
      'mengenal bahaya cedera ringan saat berolahraga dan cara pencegahan dasarnya',
      'melakukan aktivitas gerak berirama beregu dengan kompak dan penuh tanggung jawab',
      'memilih jajanan sehat dan memahami cara mencuci tangan dengan sabun yang benar',
    ],
    4: [
      'mempraktikkan variasi dan kombinasi gerak dasar dalam permainan invasi, net, dan lapangan',
      'mempraktikkan aktivitas latihan kebugaran jasmani untuk meningkatkan daya tahan tubuh',
      'mempraktikkan rangkaian gerak dasar senam lantai dan senam ketangkasan secara aman',
      'memahami prinsip keselamatan di air serta dasar pengenalan gerak renang',
      'memahami konsep pemeliharaan kebersihan diri dan pencegahan penyakit menular',
      'mempraktikkan teknik dasar pencak silat atau permainan tradisional daerah secara sportif',
      'menunjukkan sikap disiplin, tanggung jawab, dan kepemimpinan dalam aktivitas kelompok',
      'menerapkan pengukuran sederhana denyut nadi sebelum dan sesudah berolahraga',
    ],
    5: [
      'mempraktikkan kombinasi keterampilan gerak dalam permainan bola besar dan bola kecil secara taktis',
      'mempraktikkan latihan kebugaran jasmani (push up, sit up, lari bolak-balik) secara terukur',
      'memahami bahaya merokok, minuman beralkohol, dan NAPZA bagi kesehatan tubuh',
      'mempraktikkan variasi gerak dominan senam lantai dan aktivitas gerak berirama kreatif',
      'mempraktikkan gerak dasar lari, lompat jauh, dan lempar roket/turbo dengan teknik benar',
      'memahami pertolongan pertama pada kecelakaan (P3K) ringan di sekolah dan rumah',
      'memahami cara menjaga kesehatan alat reproduksi pada masa menjelang pubertas',
      'menunjukkan sportivitas tinggi, empati, dan fair play dalam setiap pertandingan kelas',
    ],
    6: [
      'menguasai variasi dan kombinasi gerak spesifik permainan bola besar, bola kecil, dan atletik',
      'merancang dan melakukan program latihan kebugaran jasmani sederhana secara mandiri',
      'mempraktikkan rangkaian gerak senam lantai dan aktivitas ritmik dengan koordinasi matang',
      'memahami perubahan fisik, mental, serta cara menjaga kebersihan reproduksi pada masa pubertas',
      'menerapkan keterampilan gerak renang dasar dan etika keselamatan di lingkungan air',
      'mempraktikkan variasi gerak dasar pencak silat sebagai warisan budaya dan kebugaran',
      'menganalisis pola hidup sehat, gizi seimbang, dan pencegahan penyakit tidak menular',
      'menunjukkan sikap kepemimpinan, kejujuran, dan kerja sama tim dalam kegiatan olahraga',
    ],
  },

  // 7. Seni Rupa / SBK
  SBK: {
    1: [
      'mengenal unsur rupa titik, garis, warna primer, dan bentuk geometris di sekitar',
      'menggambar ekspresif sederhana menggunakan pensil warna atau krayon secara kreatif',
      'membuat karya kolase atau tempel sederhana dari kertas warna dan bahan alam',
      'menceritakan hasil karya seni buatan sendiri dengan percaya diri di depan teman',
      'menggunting, melipat, dan menempel kertas dengan teknik rapi dan aman',
      'mengenal berbagai jenis tekstur benda (halus, kasar, lembut) melalui pengamatan',
      'membuat model tiga dimensi sederhana dari plastisin atau tanah liat',
      'menjaga kerapian dan kebersihan alat serta area berkarya seni rupa',
    ],
    2: [
      'membedakan warna primer, warna sekunder, dan memadukannya dalam gambar berwarna',
      'menggambar bentuk benda dan pemandangan alam sekitar dengan komposisi seimbang',
      'membuat karya seni rupa cetak tinggi sederhana menggunakan bahan alam (pelepah/daun)',
      'membuat karya tiga dimensi sederhana berupa topeng atau hiasan dari barang bekas',
      'mengenal pola berulang (ritme) sederhana dalam gambar dekoratif',
      'mengapresiasi karya seni teman dengan bahasa yang santun dan membangun',
      'mengenal teknik melipat kertas (origami) menjadi bentuk hewan atau benda sederhana',
      'menunjukkan sikap kreatif, tekun, dan mandiri dalam menyelesaikan tugas berkarya',
    ],
    3: [
      'mengenal dan menerapkan prinsip keseimbangan serta ritme pada gambar dekoratif',
      'mengeksplorasi teknik mewarnai gradasi menggunakan krayon, pensil warna, atau cat air',
      'membuat karya mozaik, montase, atau anyaman sederhana dari kertas maupun bahan alam',
      'memberikan tanggapan dan apresiasi terhadap keindahan karya seni rupa daerah sekitar',
      'menggambar cerita sederhana berdasarkan pengalaman atau dongeng anak',
      'membuat karya kerajinan tangan sederhana dengan memanfaatkan bahan daur ulang',
      'mengenal motif hias nusantara yang sering digunakan pada kain atau ukiran daerah',
      'memamerkan dan menjelaskan bahan serta teknik pembuatan karyanya dengan runtut',
    ],
    4: [
      'mengenal unsur rupa garis, bentuk, tekstur, dan warna serta menerapkannya pada gambar dekoratif',
      'membuat karya seni rupa dua dimensi bertema lingkungan dengan komposisi proporsional',
      'membuat karya kerajinan dari bahan daur ulang atau anyaman dengan kerapian tinggi',
      'mengapresiasi karya seni rupa lokal dan nasional dengan menyampaikan alasan estetis sederhana',
      'memahami teknik cetak sablon/stempel sederhana atau kolase bertekstur',
      'merancang sketsa rumah adat atau objek arsitektur sederhana dengan memperhatikan proporsi',
      'menggunakan prinsip gelap-terang dasar untuk memberikan kesan volume pada gambar',
      'menyajikan ulasan singkat tentang proses berkarya dan makna karya yang dibuat',
    ],
    5: [
      'menerapkan prinsip ritme, proporsi, keseimbangan, dan kesatuan dalam karya seni rupa',
      'berkarya seni rupa dua dan tiga dimensi memanfaatkan bahan alam atau daur ulang secara kreatif',
      'merancang gambar ilustrasi, komik sederhana, atau poster bertema sosial dan lingkungan',
      'mengapresiasi ragam seni rupa nusantara (batik, tenun, ukir, keramik) beserta fungsinya',
      'mempraktikkan teknik menggambar perspektif satu titik hilang secara sederhana',
      'membuat karya makramé, simpul, atau anyaman tiga dimensi yang memiliki nilai guna',
      'mengolah pencampuran warna harmonis (analog dan komplementer) dalam lukisan',
      'mengomunikasikan konsep, pesan, dan proses penciptaan karya dalam pameran kelas',
    ],
    6: [
      'menciptakan karya seni rupa fungsional dan estetis berdasarkan pengamatan lingkungan sekitar',
      'menerapkan teknik perspektif, gelap-terang, dan komposisi warna secara terarah dan matang',
      'merancang dan membuat karya poster, batik jumputan, atau kriya bernilai budaya lokal',
      'mengkritisi dan mengapresiasi karya seni rupa sendiri maupun teman secara objektif dan santun',
      'membuat karya patung/model tiga dimensi sederhana dari bahan ramah lingkungan',
      'mengeksplorasi tipografi dan tata letak sederhana untuk media kampanye sekolah',
      'mendokumentasikan proses berkarya dalam portofolio seni rupa secara sistematis',
      'mempresentasikan ide dan nilai budaya di balik karya seni yang dipamerkan',
    ],
  },

  // 8. Bahasa Inggris (Fase B & C — Kelas 3–6)
  BIG: {
    1: [
      'merespons salam sederhana (good morning, hello, goodbye) dengan pelafalan tepat',
      'mengenal dan menyebutkan nama warna serta angka 1–10 dalam bahasa Inggris',
      'mengenal kosakata benda di dalam kelas melalui gambar dan lagu',
      'mengikuti instruksi sederhana guru (stand up, sit down, clap your hands)',
    ],
    2: [
      'memperkenalkan nama dan umur secara sederhana dalam bahasa Inggris',
      'menyebutkan kosakata anggota keluarga, hewan peliharaan, dan buah-buahan',
      'menghitung dan menyebutkan angka 1–20 dalam konteks sehari-hari',
      'membaca kata dan frasa sangat pendek bergambar dengan pengucapan baik',
    ],
    3: [
      'mengucapkan salam, perkenalan diri, dan merespons instruksi lisan sederhana di kelas',
      'mengenal kosakata benda di sekolah, anggota tubuh, warna, dan angka 1–50',
      'menyebutkan nama hari, bulan, makanan, dan minuman favorit dalam kalimat sederhana',
      'membaca dan menulis kata serta frasa pendek bahasa Inggris dengan bantuan gambar',
      'menggunakan kata ganti sederhana (I, you, he, she, it) dan to be (am, is, are)',
      'mengungkapkan rasa suka dan tidak suka (I like / I don’t like) secara lisan',
      'memahami isi dialog pendek bergambar tentang aktivitas harian di kelas',
      'menyebutkan benda-benda di dalam ruangan beserta letak sederhana (in, on, under)',
    ],
    4: [
      'mengungkapkan aktivitas sehari-hari, waktu (telling time), dan angka 1–100 secara lisan dan tulis',
      'menggunakan preposisi tempat dan kata kerja present continuous untuk mendeskripsikan kegiatan',
      'memahami teks pendek bergambar tentang ruang di rumah, transportasi, dan profesi',
      'bertanya dan menjawab informasi sederhana menggunakan pola kalimat tanya (what, where, how)',
      'mendeskripsikan kegiatan rutin pagi hingga malam menggunakan kalimat sederhana',
      'menggunakan kata sifat (big, small, tall, fast) untuk mendeskripsikan benda atau hewan',
      'menulis beberapa kalimat pendek tentang kegiatan favorit bersama keluarga',
      'mengenali kosakata rambu dan arah sederhana di lingkungan sekitar',
    ],
    5: [
      'mendeskripsikan rasa makanan, minuman, harga (currency), dan bagian tubuh dalam kalimat sederhana',
      'mengidentifikasi ungkapan meminta bantuan dan menawarkan sesuatu secara santun',
      'memahami teks deskriptif pendek tentang hewan, orang, dan tempat di lingkungan sekitar',
      'menulis kalimat dan paragraf pendek tentang pengalaman atau rutinitas dengan tata bahasa dasar',
      'menggunakan pola perbandingan sederhana (bigger, smaller, taller than) dalam kalimat',
      'menyebutkan keluhan kesehatan ringan (headache, toothache, fever) dan saran sederhana',
      'menceritakan kegiatan masa lalu sederhana menggunakan past tense dasar (was, were, played)',
      'berdialog pendek secara berpasangan tentang hobi dan cita-cita',
    ],
    6: [
      'menceritakan pengalaman masa lalu sederhana menggunakan pola simple past tense secara tepat',
      'memahami ide pokok dan informasi rinci dari teks naratif maupun deskriptif pendek',
      'mengungkapkan rencana masa depan sederhana menggunakan going to atau will',
      'menulis paragraf pendek atau surat sederhana dengan kosakata bervariasi dan tanda baca tepat',
      'mengajukan dan menjawab pertanyaan tentang jadwal, waktu, dan kegiatan akhir pekan',
      'memahami instruksi prosedur sederhana (resep minuman atau kerajinan) berbahasa Inggris',
      'menyajikan deskripsi lisan singkat tentang tempat wisata atau budaya daerah dalam bahasa Inggris',
      'memperagakan percakapan sehari-hari dengan pelafalan, intonasi, dan kepercayaan diri baik',
    ],
  },

  // 9. Muatan Lokal (Bahasa Daerah)
  MLK: {
    1: [
      'menyimak dan melaksanakan instruksi lisan sederhana dalam bahasa daerah dengan respons tepat',
      'menyebutkan nama benda di sekitar rumah dan kelas menggunakan kosakata bahasa daerah',
      'membaca suku kata dan kata sederhana berbahasa daerah dengan pelafalan yang tepat',
      'membiasakan menyapa guru, orang tua, dan teman menggunakan ragam bahasa daerah yang santun',
      'mengenal tembang atau lagu permainan anak daerah setempat dengan riang',
      'menyebutkan nama anggota tubuh dan keluarga menggunakan bahasa daerah yang benar',
      'menebalkan atau menyalin kata pendek berbahasa daerah secara rapi',
      'menceritakan kegiatan pagi di rumah dengan kalimat sangat sederhana berbahasa daerah',
    ],
    2: [
      'memahami isi cerita fabel atau dongeng daerah sederhana yang dibacakan oleh guru',
      'memperkenalkan diri, keluarga, dan aktivitas harian menggunakan kalimat sederhana bahasa daerah',
      'membaca lancar teks pendek berbahasa daerah dan menjawab pertanyaan bacaan secara lisan',
      'menulis kata dasar dan melengkapi kalimat rumpang berbahasa daerah dengan ejaan tepat',
      'menggunakan ungkapan permintaan maaf, terima kasih, dan permisi dalam bahasa daerah santun',
      'mengenal permainan tradisional daerah beserta istilah dan aturannya',
      'menyanyikan lagu anak daerah dengan pelafalan dan ekspresi yang sesuai',
      'memahami kosakata nama hewan dan tumbuhan khas lingkungan daerah',
    ],
    3: [
      'menangkap pesan utama dari percakapan atau narasi pendek berbahasa daerah tentang lingkungan sekitar',
      'menceritakan kembali pengalaman pribadi dengan pilihan kata bahasa daerah yang komunikatif',
      'membaca nyaring syair lagu daerah, tembang dolanan, atau puisi anak dengan intonasi tepat',
      'menulis kalimat sederhana berdasarkan gambar dengan ragam bahasa daerah yang santun',
      'memahami penggunaan kata kerja dan kata sifat sehari-hari dalam bahasa daerah',
      'melakukan percakapan singkat dengan teman sebaya menggunakan etika berbicara daerah',
      'mengidentifikasi tokoh dan sifat baik dalam dongeng atau cerita rakyat setempat',
      'menghargai budaya dan kebiasaan sopan santun masyarakat daerah setempat',
    ],
    4: [
      'memahami kosakata santun dan unsur intrinsik cerita rakyat daerah dengan pelafalan yang tepat',
      'melakukan percakapan menggunakan tingkat tutur (unggah-ungguh/ondhâgghâ bhâsa) dengan tepat',
      'menulis karangan deskripsi atau narasi pendek mengenai pengalaman dan budaya lokal daerah',
      'menyajikan pantun, puisi, atau tembang daerah secara lisan dengan ekspresi yang baik',
      'mengevaluasi informasi dari teks petunjuk atau pengumuman sederhana dalam bahasa daerah',
      'mengenal kosakata terkait pekerjaan tradisional dan kesenian khas daerah',
      'memahami makna ungkapan, peribahasa, atau pesan moral dalam bacaan daerah',
      'mengenal pengenalan dasar aksara tradisi daerah (bila berlaku di wilayahnya)',
    ],
    5: [
      'menganalisis pesan moral dari paparan lisan sastra daerah seperti pantun, peribahasa, atau kidung',
      'berdiskusi atau menyampaikan sambutan singkat berbahasa daerah dengan lafal dan ekspresi tepat',
      'memahami isi teks nonfiksi sederhana tentang tradisi, kesenian, dan kearifan lokal daerah',
      'menulis karya sastra sederhana berupa puisi, pantun, atau surat pribadi dalam bahasa daerah',
      'menerapkan tingkat tutur bahasa daerah secara tepat saat berbicara kepada orang lebih tua',
      'meringkas cerita legenda atau sejarah lokal menggunakan bahasa daerah yang runtut',
      'membaca dan menulis kata atau kalimat sederhana dalam aksara daerah setempat',
      'mempresentasikan profil makanan, pakaian, atau upacara adat daerah dengan percaya diri',
    ],
    6: [
      'menyimak secara kritis berbagai jenis teks lisan sastra maupun nonsastra daerah',
      'menceritakan kembali cerita rakyat atau legenda daerah secara kreatif, runtut, dan santun',
      'menemukan makna tersurat dan tersirat dari teks sastra klasik daerah atau dialog tradisional',
      'menulis laporan sederhana, ringkasan, atau artikel pendek tentang kebudayaan daerah',
      'menyusun dan membawakan pidato singkat atau drama sederhana dalam bahasa daerah',
      'mempraktikkan tata krama berbahasa daerah secara konsisten dalam pergaulan sehari-hari',
      'membaca dan menulis kalimat pendek dengan aksara tradisional daerah secara teliti',
      'melestarikan kekayaan bahasa dan kesenian lokal melalui proyek kreatif kelompok',
    ],
  },
};

function resolveKodeBank(mapel: MataPelajaran): string {
  const k = mapel.kode.toUpperCase().trim();
  if (TP_BANK_SD[k]) return k;
  const n = mapel.nama.toUpperCase();
  if (n.includes('AGAMA')) return 'PAI';
  if (n.includes('PANCASILA') || n.includes('PPKN')) return 'PP';
  if (n.includes('INDONESIA')) return 'BIN';
  if (n.includes('MATEMATIKA')) return 'MTK';
  if (n.includes('IPAS') || n.includes('ILMU PENGETAHUAN')) return 'IPAS';
  if (n.includes('JASMANI') || n.includes('OLAHRAGA') || n.includes('PJOK')) return 'PJOK';
  if (n.includes('SENI') || n.includes('SBK') || n.includes('SBDP')) return 'SBK';
  if (n.includes('INGGRIS')) return 'BIG';
  if (n.includes('MUATAN LOKAL') || n.includes('DAERAH') || n.includes('JAWA') || n.includes('MADURA') || n.includes('SUNDA') || n.includes('BALI')) {
    return 'MLK';
  }
  return '';
}

const normalizeDesc = (s: string) =>
  s.toLowerCase().replace(/[^a-z0-9]/g, '');

/**
 * Membangkitkan daftar TP awal untuk satu mata pelajaran di seluruh tingkat Kelas 1–6.
 * `defaultActiveCount` menentukan berapa TP pertama per tingkat yang langsung dicentang (aktif).
 */
export function buildTpListForMapel(
  mapelKode: string,
  mapelSlug: string,
  defaultActiveCount = 3
): TujuanPembelajaran[] {
  const byTingkat = TP_BANK_SD[mapelKode.toUpperCase()];
  if (!byTingkat) return [];

  const result: TujuanPembelajaran[] = [];
  for (const tingkat of [1, 2, 3, 4, 5, 6]) {
    const items = byTingkat[tingkat] ?? [];
    items.forEach((deskripsi, idx) => {
      result.push({
        id: `tp-${mapelSlug}-k${tingkat}-${idx + 1}`,
        tingkat,
        kode: `TP.${tingkat}.${idx + 1}`,
        deskripsi,
        aktif: idx < defaultActiveCount,
      });
    });
  }
  return result;
}

/**
 * Menambahkan referensi TP dari TP_BANK_SD yang belum ada ke `mapelList`
 * tanpa menghapus atau menimpa TP milik pengguna yang sudah ada.
 */
export function mergeBankTpsIntoMapelList(
  mapelList: MataPelajaran[],
  options?: { mapelId?: string; tingkat?: number; autoCheckIfEmpty?: boolean }
): { nextList: MataPelajaran[]; addedCount: number } {
  let addedCount = 0;
  const targetTingkats = options?.tingkat ? [options.tingkat] : [1, 2, 3, 4, 5, 6];

  const nextList = mapelList.map((m) => {
    if (options?.mapelId && m.id !== options.mapelId) return m;
    const bankKode = resolveKodeBank(m);
    if (!bankKode) return m;
    const byTingkat = TP_BANK_SD[bankKode];
    if (!byTingkat) return m;

    const existingDescs = new Set(
      m.tpList.map((t) => `${t.tingkat}__${normalizeDesc(t.deskripsi)}`)
    );
    const additions: TujuanPembelajaran[] = [];

    for (const tingkat of targetTingkats) {
      const refs = byTingkat[tingkat] ?? [];
      const currentCountForTingkat = m.tpList.filter((t) => t.tingkat === tingkat).length;
      const shouldActivateFirstFew =
        options?.autoCheckIfEmpty !== false && currentCountForTingkat === 0;
      let seq = currentCountForTingkat;

      refs.forEach((deskripsi, idx) => {
        const key = `${tingkat}__${normalizeDesc(deskripsi)}`;
        if (existingDescs.has(key)) return;
        seq += 1;
        additions.push({
          id: `tp-ref-${m.id}-k${tingkat}-${Date.now()}-${idx}`,
          tingkat,
          kode: `TP.${tingkat}.${seq}`,
          deskripsi,
          aktif: shouldActivateFirstFew ? idx < 3 : false,
        });
        existingDescs.add(key);
        addedCount += 1;
      });
    }

    if (additions.length === 0) return m;
    return {
      ...m,
      tpList: [...m.tpList, ...additions],
    };
  });

  return { nextList, addedCount };
}
