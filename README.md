AllyX-RGB

A lightweight, native Decky Loader plugin for controlling the analog stick RGB rings on the ASUS ROG Ally and ROG Ally X (Bazzite / SteamOS) directly via the Linux kernel sysfs interface.

Plugin Decky Loader siêu nhẹ điều khiển dải đèn LED RGB quanh cần analog cho ASUS ROG Ally và ROG Ally X (Bazzite / SteamOS) trực tiếp thông qua giao diện sysfs của nhân Linux.

✨ Features / Tính năng nổi bật

Zero Background Daemons / Không dịch vụ nền nặng nề: Communicates directly with /sys/class/leds/ally:rgb:joystick_rings (multi_intensity & brightness) without requiring external RGB services or conflicting with kernel asus-wmi drivers.

Full HSV Color Picker / Bảng chọn màu HSV trực quan:

Interactive 2D Saturation/Value touch & D-pad friendly pad.

Hue spectrum slider, live HEX/RGB readout, and 24 quick-pick color swatches.

8 Lighting Modes / 8 chế độ hiệu ứng:

1 Màu tĩnh (Static): Single solid color across both sticks.

Trái / Phải (Left / Right Split): Independent colors for left and right analog rings.

Đan chéo (Crossed Zones): Alternating 4-zone color split across left and right rings.

Chuyển nhịp (Dual Fade): Smooth breathing transition between two selected colors.

Nhịp thở (Breathing): Smooth sine-wave pulse on a single color.

Nhấp nháy (Strobing): Adjustable strobe effect.

Cầu vồng (Rainbow Wave): 4-zone rotating rainbow chase across all LED segments.

Đa sắc (Color Cycle): Synchronized full-spectrum color cycling.

Dual-Color Presets / Cặp màu mẫu: Quick-select dual-tone presets with overlapping circular color indicators.

📦 Installation / Cài đặt

Download the latest AllyX-RGB-v1.0.0.zip archive from the Releases page.

Switch to Gaming Mode on your ROG Ally / Ally X and open Decky Loader (Quick Access Menu).

Go to Settings (Gear icon) → enable Developer Mode.

Open the Developer tab → select Install Plugin from ZIP and choose AllyX-RGB-v1.0.0.zip.

🛠️ Build from Source / Tự đóng gói từ mã nguồn

# Install dependencies & bundle frontend
npm install
npm run build

# Package release ZIP (must contain a single root AllyX-RGB/ folder)
mkdir -p release/AllyX-RGB/dist
cp main.py plugin.json package.json release/AllyX-RGB/
cp dist/index.js release/AllyX-RGB/dist/
cd release && zip -r ../AllyX-RGB-v1.0.0.zip AllyX-RGB/


⚙️ Requirements / Yêu cầu hệ thống

Hardware: ASUS ROG Ally (2023) or ASUS ROG Ally X (2024).

OS: Bazzite, SteamOS, or any Linux distribution with asus-wmi kernel LED support exposing /sys/class/leds/ally:rgb:joystick_rings.

Loader: Decky Loader (API v1) with root flag enabled in plugin.json.

📄 License

MIT License — see LICENSE for details.
