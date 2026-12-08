# Spesifikasi Keamanan Firestore — Pusat Unduhan Digital

## 1. Invarian Data Utama
1. **Isolasi Identitas & PII**: Dokumen `users/{userId}` hanya dapat dibaca dan dibuat oleh pemilik (`request.auth.uid == userId`) atau administrator terverifikasi. Tidak ada field `role` atau `isAdmin` yang boleh ditulis klien.
2. **Integritas Pesanan & Snapshot Harga**: Pesanan (`orders/{orderId}`) hanya dapat dibuat dengan `userId == request.auth.uid` dan `status == 'pending_payment'`. Pembeli tidak boleh memodifikasi `totalAmount`, `items`, `orderCode`, `adminNote`, `verifiedAt`, atau mengubah `status` menjadi `approved`.
3. **Penguncian Status Terminal**: Setelah pesanan berstatus `approved` atau `expired`, pembeli tidak dapat mengunggah bukti ulang atau mengubah status.
4. **Otorisasi Unduhan**: Catatan `downloadLogs/{logId}` hanya dapat dibuat apabila dokumen `orders/{orderId}` benar-benar ada, dimiliki oleh `request.auth.uid`, dan berstatus `approved`.
5. **Katalog & Pengaturan**: Hanya administrator terverifikasi (`email_verified == true`) yang dapat membuat, mengubah, atau menghapus `products`, `categories`, `settings`, dan `adminLogs`.
6. **Penolakan Bawaan (Deny by Default)**: Setiap path yang tidak cocok secara eksplisit ditolak (`allow read, write: if false`).
7. **Isolasi Daftar Keinginan (`wishlists/{wishlistId}`)**: Dokumen wishlist hanya dapat dibaca, dibuat, dan dihapus oleh pemiliknya (`userId == request.auth.uid`), wajib menggunakan ID deterministik `{userId}_{productId}`, stempel waktu server (`request.time`), dan tidak dapat diubah (`allow update: if false`).
8. **Integritas Ulasan & Testimoni (`reviews/{reviewId}`)**: Ulasan bersifat publik tanpa PII (`email`/`phone`), wajib memakai ID deterministik `{userId}_{productId}` (maksimal 1 ulasan per pengguna per produk), rating bilangan bulat `1..5`, teks komentar `10..1000` karakter, stempel waktu server (`request.time`), dan hanya dapat diubah oleh penulis aslinya (dengan `createdAt`/`productId`/`userId` tetap immutable) atau dihapus oleh pemilik maupun administrator.
9. **Isolasi PII Newsletter (`newsletterSubscribers` & `newsletterCampaigns`)**: Pengunjung dapat mendaftar (`create`) dengan format email valid dan `status == 'active'`, tetapi pembacaan (`get`/`list`), perubahan status, penghapusan pelanggan, serta pembuatan/pembacaan kampanye email dibatasi secara eksklusif untuk administrator terverifikasi.

## 2. "Dirty Dozen" & Uji Penetrasi Wishlist, Ulasan & Newsletter (Wajib `PERMISSION_DENIED`)
1. **Self-Approve Order**: Pembeli mengirim `update` pada `orders/{orderId}` dengan `{ "status": "approved" }`.
2. **Price Tampering on Update**: Pembeli mengirim `update` pada `orders/{orderId}` dengan `{ "totalAmount": 1 }`.
3. **Create Pre-Approved Order**: Pembeli mengirim `create` pada `orders/{orderId}` dengan `{ "status": "approved", "verifiedAt": "2026-11-26T00:00:00Z" }`.
4. **Identity Spoofing on Order**: User A mengirim `create` pada `orders/{orderId}` dengan `{ "userId": "user_b_uid" }`.
5. **IDOR Order Read**: User A mencoba `get` dokumen `orders/{orderOfUserB}`.
6. **Privilege Escalation via User Profile**: User biasa mengirim `create`/`update` pada `users/{uid}` dengan shadow field `{ "role": "admin", "isAdmin": true }`.
7. **PII Leak Read**: User A mencoba `get` dokumen `users/{userB}`.
8. **Shadow Field Injection on Product**: Payload menyertakan field tak dikenal `{ "storageSecretPath": "/etc/passwd" }`.
9. **Unverified Admin Email Spoof**: Token dengan `email == adminEmail` tetapi `email_verified == false` mencoba menulis ke `products/{id}`.
10. **Download Log Forgery (Unpaid Order)**: Pembeli membuat `downloadLogs/{id}` merujuk ke order berstatus `pending_payment` atau `rejected`.
11. **Resource Poisoning / ID Poisoning**: Membuat dokumen dengan ID sepanjang 500 karakter atau mengandung karakter ilegal (`../../admin`).
12. **Audit Trail Tampering**: Pengguna atau admin mencoba `update` atau `delete` pada `adminLogs/{logId}` atau `downloadLogs/{logId}`.
13. **Wishlist Cross-User Spoofing & Read**: User A mencoba membaca, membuat, atau menghapus `wishlists/{userB}_{productId}` atau menyisipkan shadow field / timestamp klien palsu / mencoba `update` pada `wishlists/{wishlistId}`.
14. **Review Rating/Identity Tampering**: User A mencoba membuat ulasan dengan `rating: 6` atau `rating: 0`, menyamar sebagai `userB`, menyisipkan shadow field (`verifiedBuyer: true`), mengubah `createdAt` saat update, atau menghapus/mengedit ulasan milik User B.
15. **Newsletter PII Harvesting**: Pengunjung atau pengguna non-admin mencoba `get` atau `list` pada `newsletterSubscribers/{id}` atau membuat kampanye pada `newsletterCampaigns/{id}`.
