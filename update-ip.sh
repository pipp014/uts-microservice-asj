#!/bin/bash

# 1. Ambil IP terbaru
NEW_IP=$(hostname -I | awk '{print $1}')

echo "------------------------------------------"
echo "Sistem OTOMATIS TOTAL (Termasuk Foto)"
echo "IP Baru: $NEW_IP"
echo "------------------------------------------"

# 2. Update file konfigurasi
sed -i "s/MINIO_ENDPOINT=.*/MINIO_ENDPOINT=$NEW_IP/g" docker-compose.yml
sed -i "s|MINIO_EXTERNAL_ENDPOINT=.*|MINIO_EXTERNAL_ENDPOINT=http://$NEW_IP:9000|g" docker-compose.yml
sed -i "s|const API_URL = .*|const API_URL = 'http://$NEW_IP:8080/users';|g" frontend/index.html

echo "[OK] Konfigurasi File Berhasil Diupdate."

# 3. Restart Docker
docker-compose up -d --build

# 4. OTOMATIS UPDATE FOTO DI DATABASE
# Script ini akan mencari link IP lama (apapun itu) dan menggantinya ke IP baru
echo "Sedang memperbaiki link foto di database..."
docker exec -it postgres psql -U admin -d ats -c "UPDATE users SET photo = REGEXP_REPLACE(photo, 'http://[0-9.]+:9000', 'http://$NEW_IP:9000'), profile_picture = REGEXP_REPLACE(photo, 'http://[0-9.]+:9000', 'http://$NEW_IP:9000'), image = REGEXP_REPLACE(photo, 'http://[0-9.]+:9000', 'http://$NEW_IP:9000');"
docker exec -it postgres psql -U admin -d ats -c "UPDATE users SET photo = REPLACE(photo, 'localhost', '$NEW_IP'), profile_picture = REPLACE(photo, 'localhost', '$NEW_IP'), image = REPLACE(photo, 'localhost', '$NEW_IP');"

echo "------------------------------------------"
echo "SEMUA BERES, PIP! FOTO HARUSNYA MUNCUL."
echo "Buka: http://$NEW_IP:3000"
echo "------------------------------------------"
