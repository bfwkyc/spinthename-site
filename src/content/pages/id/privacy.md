---
title: "Kebijakan Privasi"
description: "Cara Spin the Name menangani email pertanyaan dan masa simpannya, apa yang tersimpan di peramban Anda, serta cara mengajukan permintaan."
effective: 2026-11-07
reviewed: true
updated: 2026-11-21
---

Operator Spin the Name (spinthename.net), Pin, menetapkan kebijakan privasi ini untuk memberi tahu informasi pribadi apa yang diproses di situs ini, untuk tujuan apa, dan kapan informasi itu dihapus.
Operator hanya ditampilkan dengan nama samaran Pin.

## 1. Tujuan pemrosesan informasi pribadi

Operator memproses informasi pribadi agar dapat membaca dan membalas pertanyaan yang dikirim lewat email.

## 2. Informasi pribadi yang diproses

Jika Anda mengirim email pertanyaan, operator menerima dua hal berikut.

- Alamat email pengirim
- Isi pesan email

Situs ini tidak memiliki pendaftaran anggota, login, atau formulir pertanyaan.
Mengirim email adalah pilihan Anda, dan roda tetap bisa dipakai tanpa mengirim email.
Daftar yang Anda tulis di roda disimpan di peramban pengunjung dan tidak dikirim ke server oleh kode situs; dijelaskan terpisah di bagian 3.
Informasi koneksi yang diproses Cloudflare saat halaman dibuka dijelaskan di bagian 7.

## 3. Daftar yang disimpan di peramban dan tautan berbagi

Daftar yang Anda tulis di roda disimpan di ruang penyimpanan peramban pengunjung (localStorage), dan kode situs tidak memuat kode yang mengirim daftar ini lewat jaringan.
Pemilihan juga dilakukan di dalam peramban, dan riwayat putaran serta hasilnya tidak disimpan; keduanya hanya ada selama halaman terbuka.

Nilai yang disimpan situs ini di peramban adalah sebagai berikut.

- Seluruh teks di kotak item halaman utama (nama penyimpanan stn.items.v1), bersama satu daftar sebelumnya yang ikut tersimpan dalam data yang sama. Daftar sebelumnya berisi daftar Anda sendiri yang tepat sebelum Anda menimpanya dengan daftar bersama yang sudah diedit, atau tepat sebelum Anda menekan ‘Acak’ atau ‘Hapus daftar’. Jika dikembalikan, daftar sekarang dan daftar sebelumnya bertukar tempat. Penjelasan lebih lanjut ada di ‘Daftar sebelumnya’ di bawah.
- Pengaturan suara, kurangi gerakan, dan urutan melihat riwayat putaran (‘Terbaru dulu’ atau ‘Urutan terpilih’) (nama penyimpanan stn.prefs.v1; riwayatnya sendiri tidak disimpan).
- Daftar di halaman Urutan presentasi dan halaman Menu makan siang (disimpan terpisah untuk tiap halaman), bersama daftar sebelumnya untuk tiap halaman yang ikut tersimpan dalam data yang sama.

Untuk memastikan penyimpanan berfungsi, halaman menulis nilai bernama stn.probe lalu segera menghapusnya.
Jika peramban memblokir penyimpanan atau ruang penyimpanan penuh, roda tetap bisa dipakai, tetapi daftar akan hilang saat halaman ditutup.
Peramban juga dapat menghapus data tersimpan dengan sendirinya setelah jangka waktu tertentu, dan cara ini dapat diatur oleh pengguna.

### Daftar sebelumnya

Daftar sebelumnya adalah satu daftar lama yang disimpan peramban agar dapat dikembalikan dengan tombol pengembalian di panel item (misalnya ‘Kembali ke sebelum diacak’, ‘Kembali ke sebelum dihapus’, atau ‘Kembali ke daftar saya sebelumnya’). Daftar ini disimpan dalam data yang sama dengan daftar.
Daftar sebelumnya dibuat dalam tiga keadaan.

- Saat pertama kali Anda mengedit daftar bersama di kotak item dan menimpa daftar tersimpan Anda, daftar yang tersimpan pada saat itu menjadi daftar sebelumnya, jika ada dan berbeda dari teks yang diedit.
- Saat Anda menekan ‘Acak’ dan urutannya berubah, teks yang ada di kotak item tepat sebelum ditekan menjadi daftar sebelumnya.
- Saat Anda menekan ‘Hapus daftar’ ketika kotak item tidak kosong, teks yang ada di kotak item tepat sebelum ditekan menjadi daftar sebelumnya.

Saat Anda melihat daftar bersama dan menekan ‘Acak’ atau ‘Hapus daftar’, perlakuannya sama dengan kasus pertama; jadi yang menjadi daftar sebelumnya adalah daftar tersimpan Anda, bukan teks di kotak, dan daftar itu dibuat hanya jika sudah ada daftar tersimpan dan berbeda dari teks baru.
‘Acak’ ditekan tetapi item kurang dari dua atau semua namanya sama sehingga urutan tidak berubah, dan saat kotak item benar-benar kosong (kotak yang hanya berisi spasi atau baris kosong dianggap tidak kosong) lalu ‘Hapus daftar’ ditekan, daftar sebelumnya tidak dibuat baru dan daftar sebelumnya yang sudah ada tetap sama.
Daftar sebelumnya hanya satu. Saat daftar sebelumnya yang baru dibuat, daftar sebelumnya yang lama ditimpa dan tidak tersimpan di mana pun.
Saat tombol pengembalian ditekan, daftar sekarang dan daftar sebelumnya bertukar tempat.
Jika Anda mengedit atau mengosongkan daftar tersimpan sendiri dengan tangan di kotak item, daftar sebelumnya tetap sama (saat pertama kali mengedit daftar bersama, berlaku seperti kasus pertama di atas: daftar sebelumnya dibuat jika sebelumnya ada daftar yang tersimpan dan berbeda dari teks yang diedit), dan situs ini tidak memiliki tombol untuk menghapus daftar sebelumnya saja.
Daftar sebelumnya berada dalam data yang sama dengan daftar, sehingga jika peramban menghapus data tersimpan situs ini, keduanya ikut terhapus; hal ini juga dijelaskan di bagian 5.

### Tautan berbagi

Saat ‘Salin tautan berbagi’ ditekan, item yang sedang ada di roda dimasukkan ke tautan setelah tanda ‘#’.
Standar HTTP (RFC 9110) menyebutkan bahwa bagian setelah ‘#’ tidak dikirim dalam permintaan.
Standar yang sama menyebutkan bahwa bagian ini dapat dilihat oleh peramban serta ekstensi atau skrip yang berjalan sebagai hasil respons.
Kode situs hanya berisi skrip milik situs sendiri, dan tidak memuat skrip dari alamat lain.

Siapa pun yang membuka tautan berbagi dapat melihat daftar di dalamnya, jadi jangan masukkan nama yang tidak ingin Anda bagikan ke tautan berbagi.
Membuka daftar bersama saja tidak mengubah daftar tersimpan Anda, tetapi jika Anda mengedit daftar bersama di kotak item, daftar itu mulai tersimpan sebagai daftar Anda di peramban ini dan menggantikan daftar yang tersimpan sebelumnya.
Daftar yang tersimpan sebelumnya tidak dihapus: ia tetap menjadi satu daftar sebelumnya, yang dapat dikembalikan dengan tombol ‘Kembali ke daftar saya sebelumnya’.
Saat tombol itu ditekan, kedua daftar bertukar tempat, sehingga daftar yang baru Anda edit menjadi daftar sebelumnya, dan tombol yang sama berubah menjadi ‘Kembali ke daftar yang baru saya edit’.
Saat Anda melihat daftar bersama, ‘Acak’ untuk mengubah urutan atau ‘Hapus daftar’ diperlakukan seperti mengedit di kotak item, dan daftar yang berubah menjadi daftar tersimpan Anda di peramban ini.
‘Hapus daftar’ kemudian mengosongkan daftar bersama di layar dan juga membuat daftar tersimpan Anda kosong; jika Anda punya daftar tersimpan yang tidak kosong, daftar itu tetap menjadi daftar sebelumnya.

## 4. Anak-anak

Situs ini tidak ditujukan untuk pengguna utama berusia di bawah 14 tahun.
Wali hukum (법정대리인) dari anak berusia di bawah 14 tahun dapat mengajukan permintaan atas informasi pribadi anak tersebut dengan cara yang dijelaskan di bagian 11.

## 5. Masa simpan dan penghapusan

Operator menghapus email pertanyaan (alamat pengirim dan isinya) enam bulan setelah tanggal balasan.
Email pertanyaan yang belum dibalas dihapus enam bulan setelah tanggal diterima.
Email pertanyaan yang masa simpannya sudah lewat dihapus tanpa ditunda.
Penghapusan berarti menghapus email itu dari akun Gmail yang hanya dipakai untuk situs ini, tempat email tersebut disimpan.
Catatan yang disimpan Cloudflare dan Google menurut aturan mereka sendiri terpisah dari masa simpan ini; catatan penerusan email Cloudflare dijelaskan di bagian 7.

Daftar dan pengaturan di roda bukan informasi yang disimpan operator; keduanya tetap berada di peramban Anda.
Mengedit atau mengosongkan daftar sendiri dengan tangan di kotak item tidak menghapus daftar sebelumnya.
Pada daftar sendiri, jika ‘Acak’ mengubah urutan atau ‘Hapus daftar’ mengosongkan kotak item, daftar tepat sebelum ditekan menjadi daftar sebelumnya dan tetap tersimpan di peramban ini; jadi daftar yang dihapus dengan ‘Hapus daftar’ juga tetap tersimpan sebagai daftar sebelumnya.
Saat melihat daftar bersama, daftar tersimpan Anda menjadi daftar sebelumnya sebagaimana diuraikan di atas.
Situs ini tidak memiliki tombol untuk menghapus daftar sebelumnya saja.
Daftar dan daftar sebelumnya adalah satu data tersimpan, sehingga jika peramban menghapus data situs ini, keduanya ikut terhapus.

## 6. Pemberian kepada pihak lain

Operator tidak memberikan email pertanyaan kepada orang atau perusahaan lain dan tidak menjualnya.
Pemrosesan yang dilakukan perusahaan yang meneruskan dan menyimpan email dijelaskan di bagian 7.

## 7. Perusahaan yang menangani email dan halaman

Untuk meneruskan email dan menyampaikan halaman, situs ini memakai Cloudflare; untuk menyimpan email pertanyaan, situs ini memakai Gmail milik Google.
Uraian di bawah tentang cara setiap perusahaan menangani informasi bersumber dari dokumen yang dipublikasikan oleh perusahaan tersebut.

### Cloudflare: penerusan email

Email yang dikirim ke [contact@spinthename.net](mailto:contact@spinthename.net) diterima oleh Cloudflare Email Routing dan diteruskan ke akun Gmail yang hanya dipakai operator untuk situs ini.
Dokumentasi Cloudflare menyebutkan bahwa catatan penerusan email memuat pengirim, penerima, subjek, ID pesan, dan hasil pemrosesan, serta bahwa catatan ini dapat diperiksa untuk 31 hari terakhir dan disimpan selama periode itu.

### Cloudflare: pengiriman halaman

Situs ini diatur agar file halamannya diunggah ke Cloudflare dan Cloudflare yang mengirimkannya ke pengunjung.
Kebijakan Privasi Cloudflare (berlaku sejak 4 November 2025) menyebutkan bahwa Cloudflare memproses interaksi orang yang mengakses atau memakai situs web pelanggan Cloudflare.
Informasi itu dapat mencakup alamat IP, data perutean lalu lintas, dan informasi konfigurasi sistem, dan kebijakan tersebut tidak membatasi pada hal-hal ini.
Bagian data yang disediakan Cloudflare kepada pelanggan melalui dasbor atau antarmuka daring disebut ‘Customer Logs’.
Kebijakan yang sama menyatakan bahwa Cloudflare adalah ‘data controller’ untuk informasi pribadi yang dikumpulkannya, kecuali untuk sebagian data, termasuk Customer Logs dan konten yang melewati jaringannya atau dalam keadaan tertentu disimpan di sana, yang Cloudflare sebut sebagai ‘data processor’.
Data Processing Addendum Cloudflare menggambarkan pelanggan sebagai ‘Controller’ (atau ‘Processor’ untuk Controller lain) dan Cloudflare sebagai ‘Processor’ (atau ‘sub-Processor’).
Cloudflare tidak menyebut jumlah hari tetap untuk menyimpan informasi pribadi; ia menyatakan akan menyimpannya selama masa yang sesuai dengan tujuan usaha pada bagian 3 kebijakannya, atau selama diperlukan untuk memenuhi kewajiban hukum.

### Tempat Cloudflare menyimpan informasi

Cloudflare menggambarkan dirinya sebagai perusahaan global yang berbasis di Amerika Serikat, yang menyimpan informasi terutama di Amerika Serikat dan Wilayah Ekonomi Eropa (EEA), dan menyatakan dapat memindahkan serta mengaksesnya dari berbagai negara di dunia, termasuk negara lain tempat Grup Cloudflare beroperasi.
Untuk data pribadi yang dipindahkan dari EEA, Swiss, atau Inggris ke Amerika Serikat, Cloudflare menyatakan bergantung pada sertifikasinya di bawah EU-U.S. Data Privacy Framework, Swiss-U.S. Data Privacy Framework, dan UK Extension to the EU-U.S. Data Privacy Framework, dan bergantung pada standard contractual clauses (klausul kontrak standar) jika sertifikasi itu tidak berlaku lagi atau tidak sah.
Lampiran Cloudflare untuk pengguna di Korea Selatan (berlaku sejak 13 Juli 2026) mencantumkan negara tempat informasi pribadi dikirim ke Cloudflare, Inc. dan anak perusahaannya: Amerika Serikat, Inggris, Singapura, Australia, Jerman, Portugal, Prancis, Jepang, Kanada, Belanda, Uni Emirat Arab, India, Meksiko, Malaysia, dan Swedia.

### Google: penyimpanan email pertanyaan

Email pertanyaan yang diteruskan disimpan di akun Gmail yang hanya dipakai operator untuk situs ini.
Kebijakan Privasi Google (berlaku sejak 16 Oktober 2026) menyebutkan bahwa Google mengumpulkan konten yang dibuat, diunggah, atau diterima orang saat memakai layanannya, termasuk email yang mereka tulis dan terima.
Karena itu, email pertanyaan di akun Gmail operator ditangani sesuai kebijakan Google.
Google juga menyatakan memiliki server di seluruh dunia, sehingga informasi dapat diproses di server di luar negara tempat seseorang tinggal, dan Google menerapkan perlindungan yang sama yang tertulis dalam kebijakannya di mana pun informasi itu diproses.

## 8. Langkah keamanan (개인정보의 안전성 확보 조치)

Situs ini tidak memiliki basis data di sisi server.
Satu-satunya tempat operator menyimpan email pertanyaan adalah akun Gmail yang dipakai untuk situs ini.
Akun Gmail itu sudah mengaktifkan verifikasi dua langkah.
Akun Cloudflare yang mengelola situs, domain, dan penerusan email juga sudah mengaktifkan verifikasi dua langkah.

## 9. Cookie dan teknologi serupa

Kode situs tidak memuat kode yang membaca atau menulis cookie.
Satu-satunya penyimpanan peramban yang dipakai kode situs adalah localStorage, dan nilai yang disimpan tercantum di bagian 3.

## 10. Iklan dan data perilaku

Saat ini situs ini tidak memakai iklan dan alat analitik.
Kode situs tidak memuat kode iklan atau analitik, dan tidak memuat skrip dari alamat lain.
Kebijakan ini akan direvisi terlebih dahulu sebelum iklan dipasang.

## 11. Hak subjek data (정보주체의 권리) dan cara menggunakannya

Orang yang sudah mengirim email kepada operator dapat meminta untuk melihat, memperbaiki, atau menghapus informasi pribadinya yang dimiliki operator, dan meminta agar pemrosesannya dihentikan, serta dapat menarik persetujuan (동의 철회) yang sudah diberikan.
Jika GDPR berlaku bagi Anda, GDPR juga memberi hak untuk membatasi pemrosesan, menolak pemrosesan, dan portabilitas data; permintaan ini juga dapat dikirim dengan cara yang sama.
Kirim permintaan apa pun ke [contact@spinthename.net](mailto:contact@spinthename.net), sama seperti saat Anda mengirim pertanyaan.
Tidak perlu mendaftar atau mengisi formulir.
Permintaan juga dapat diajukan melalui agen (대리인).
Undang-Undang Perlindungan Informasi Pribadi (개인정보 보호법) dan Peraturan Pelaksanaannya (시행령) menetapkan bahwa permintaan akses harus dipenuhi dalam 10 hari, dan bahwa permintaan koreksi, penghapusan, atau penghentian pemrosesan harus diberi tahu hasil tindakannya dalam 10 hari sejak diterima.
Operator menjawab permintaan akses, koreksi, penghapusan, penghentian pemrosesan, dan permintaan sejenis dalam 10 hari sejak diterima.

Agar operator dapat menemukan email Anda, kirim permintaan dari alamat yang Anda pakai saat mengirim pertanyaan, dan sebutkan tanggal Anda mengirimnya.
Karena kode situs tidak mengirim daftar atau pengaturan roda ke operator, Anda sendiri yang mengubahnya.
Pengeditan di kotak item disimpan otomatis; ‘Acak’ dan ‘Hapus daftar’ disimpan saat ditekan; pengaturan disimpan saat tombol ‘Suara’ atau ‘Kurangi gerakan’ ditekan dan saat urutan riwayat diubah (‘Terbaru dulu’ atau ‘Urutan terpilih’).
Mengubah atau mengosongkan daftar sendiri dengan tangan di kotak item tidak mengubah daftar sebelumnya.
Pada daftar sendiri, mengosongkan kotak dengan ‘Hapus daftar’ atau mengubah urutan dengan ‘Acak’ membuat daftar tepat sebelum ditekan menjadi daftar sebelumnya dan tetap disimpan di peramban ini; daftar yang dihapus dengan ‘Hapus daftar’ juga disimpan begitu (saat melihat daftar bersama, daftar tersimpan Anda yang menjadi daftar sebelumnya).
Situs ini tidak memiliki tombol untuk menghapus daftar sebelumnya saja.
Menghapus data situs ini di peramban Anda menghapus daftar dan daftar sebelumnya sekaligus.
Cloudflare menyatakan bahwa jika pengguna akhir meminta Cloudflare untuk memenuhi permintaan hak, Cloudflare akan mengarahkan orang tersebut ke situs web pelanggan yang dipakainya.

## 12. Petugas perlindungan informasi pribadi dan kontak (개인정보 보호책임자)

Pertanyaan, keluhan, dan permintaan terkait informasi pribadi dikirim lewat email kepada petugas perlindungan informasi pribadi (개인정보 보호책임자).

- Petugas perlindungan informasi pribadi: Pin, operator situs ini
- Kontak: [contact@spinthename.net](mailto:contact@spinthename.net)

## 13. Keluhan dan tempat meminta bantuan (권익침해 구제 방법)

Jika Anda perlu melapor atau berkonsultasi karena pelanggaran informasi pribadi, Anda dapat menghubungi lembaga berikut.

- Komite Mediasi Sengketa Informasi Pribadi (개인정보분쟁조정위원회): 1833-6972 (tanpa kode area), [www.kopico.go.kr](https://www.kopico.go.kr)
- Pusat Pelaporan Pelanggaran Informasi Pribadi (개인정보침해 신고센터, Korea Internet & Security Agency, 한국인터넷진흥원): 118 (tanpa kode area), [privacy.kisa.or.kr](https://privacy.kisa.or.kr/main.do)
- Sistem Pelaporan Kejahatan Siber Badan Kepolisian Nasional Korea (경찰청 사이버범죄 신고시스템): 182 (tanpa kode area), [ecrm.police.go.kr](https://ecrm.police.go.kr/minwon/main)

Jika GDPR berlaku bagi Anda, Anda juga dapat mengajukan keluhan kepada otoritas pengawas perlindungan data.

## 14. Perubahan kebijakan ini

Jika kebijakan ini diubah, tanggal perubahannya ditampilkan pada halaman yang sama.
Tanggal berlaku dan tanggal revisi terakhir ditampilkan otomatis di bawah judul halaman.
