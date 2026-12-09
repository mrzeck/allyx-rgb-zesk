import asyncio
import colorsys
import json
import math
import os
import decky

CONFIG_PATH = os.path.join(decky.DECKY_PLUGIN_SETTINGS_DIR, "settings.json")
SYSFS_LED_DIR = "/sys/class/leds/ally:rgb:joystick_rings"

class Plugin:
    def __init__(self):
        self._debounce_task = None
        self._anim_task = None

    def _set_zones_sysfs(self, z1, z2, z3, z4, brightness: int):
        if not os.path.exists(SYSFS_LED_DIR):
            return False
        try:
            vals = [(c[0] << 16) | (c[1] << 8) | c[2] for c in (z1, z2, z3, z4)]
            with open(os.path.join(SYSFS_LED_DIR, "multi_intensity"), "w") as f:
                f.write(" ".join(str(v) for v in vals))

            bright_map = {0: 0, 1: 85, 2: 170, 3: 255}
            with open(os.path.join(SYSFS_LED_DIR, "brightness"), "w") as f:
                f.write(str(bright_map.get(brightness, 255)))
            return True
        except Exception as e:
            decky.logger.error(f"AllyX-RGB sysfs error: {e}")
            return False

    def _hsv_to_rgb(self, h: float):
        r, g, b = colorsys.hsv_to_rgb(h % 1.0, 1.0, 1.0)
        return [int(r * 255), int(g * 255), int(b * 255)]

    async def _dual_fade_loop(self, c1, c2, brightness: int, speed: int):
        delays = [0.06, 0.035, 0.02]
        delay = delays[max(0, min(2, speed))]
        steps = 45
        t = 0
        try:
            while True:
                ratio = (t % (steps * 2)) / steps
                if ratio > 1.0:
                    ratio = 2.0 - ratio
                mix = [
                    int(c1[0] + (c2[0] - c1[0]) * ratio),
                    int(c1[1] + (c2[1] - c1[1]) * ratio),
                    int(c1[2] + (c2[2] - c1[2]) * ratio),
                ]
                self._set_zones_sysfs(mix, mix, mix, mix, brightness)
                t += 1
                await asyncio.sleep(delay)
        except asyncio.CancelledError:
            pass

    async def _breathing_loop(self, c1, brightness: int, speed: int):
        delays = [0.05, 0.03, 0.018]
        delay = delays[max(0, min(2, speed))]
        t = 0.0
        try:
            while True:
                factor = 0.05 + 0.95 * (0.5 * (1.0 - math.cos(t)))
                scaled = [int(c1[0] * factor), int(c1[1] * factor), int(c1[2] * factor)]
                self._set_zones_sysfs(scaled, scaled, scaled, scaled, brightness)
                t += 0.12
                await asyncio.sleep(delay)
        except asyncio.CancelledError:
            pass

    async def _strobe_loop(self, c1, brightness: int, speed: int):
        # Hiệu ứng Nhấp nháy (Strobing) qua sysfs
        delays = [0.35, 0.18, 0.08]
        delay = delays[max(0, min(2, speed))]
        on = True
        off_color = [0, 0, 0]
        try:
            while True:
                color = c1 if on else off_color
                self._set_zones_sysfs(color, color, color, color, brightness)
                on = not on
                await asyncio.sleep(delay)
        except asyncio.CancelledError:
            pass

    async def _rainbow_wave_loop(self, brightness: int, speed: int):
        # Hiệu ứng Cầu vồng xoay đuổi qua 4 vùng LED
        steps = [0.008, 0.018, 0.035]
        step = steps[max(0, min(2, speed))]
        hue = 0.0
        try:
            while True:
                z1 = self._hsv_to_rgb(hue)
                z2 = self._hsv_to_rgb(hue + 0.25)
                z3 = self._hsv_to_rgb(hue + 0.50)
                z4 = self._hsv_to_rgb(hue + 0.75)
                self._set_zones_sysfs(z1, z2, z3, z4, brightness)
                hue = (hue + step) % 1.0
                await asyncio.sleep(0.03)
        except asyncio.CancelledError:
            pass

    async def _color_cycle_loop(self, brightness: int, speed: int):
        # Hiệu ứng Chuyển đa sắc đồng bộ cả 2 vòng
        steps = [0.004, 0.01, 0.022]
        step = steps[max(0, min(2, speed))]
        hue = 0.0
        try:
            while True:
                c = self._hsv_to_rgb(hue)
                self._set_zones_sysfs(c, c, c, c, brightness)
                hue = (hue + step) % 1.0
                await asyncio.sleep(0.03)
        except asyncio.CancelledError:
            pass

    def _apply_config(self, cfg):
        if self._anim_task and not self._anim_task.done():
            self._anim_task.cancel()
            self._anim_task = None

        c1 = [cfg["r"], cfg["g"], cfg["b"]]
        c2 = [cfg["r2"], cfg["g2"], cfg["b2"]]
        bright = cfg["brightness"]
        mode = cfg["mode"]
        speed = cfg["speed"]

        if mode == 0:
            self._set_zones_sysfs(c1, c1, c1, c1, bright)
        elif mode == 1:
            self._set_zones_sysfs(c1, c1, c2, c2, bright)
        elif mode == 2:
            self._set_zones_sysfs(c1, c2, c2, c1, bright)
        elif mode == 3:
            self._set_zones_sysfs(c1, c1, c1, c1, bright)
            if bright > 0:
                self._anim_task = asyncio.create_task(self._dual_fade_loop(c1, c2, bright, speed))
        elif mode == 4:
            self._set_zones_sysfs(c1, c1, c1, c1, bright)
            if bright > 0:
                self._anim_task = asyncio.create_task(self._breathing_loop(c1, bright, speed))
        elif mode == 5:
            self._set_zones_sysfs(c1, c1, c1, c1, bright)
            if bright > 0:
                self._anim_task = asyncio.create_task(self._strobe_loop(c1, bright, speed))
        elif mode == 6:
            if bright > 0:
                self._anim_task = asyncio.create_task(self._rainbow_wave_loop(bright, speed))
            else:
                self._set_zones_sysfs([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], 0)
        elif mode == 7:
            if bright > 0:
                self._anim_task = asyncio.create_task(self._color_cycle_loop(bright, speed))
            else:
                self._set_zones_sysfs([0, 0, 0], [0, 0, 0], [0, 0, 0], [0, 0, 0], 0)

    def _load_settings(self):
        default_cfg = {
            "r": 0, "g": 220, "b": 255,
            "r2": 255, "g2": 0, "b2": 140,
            "brightness": 3, "mode": 1, "speed": 1
        }
        if os.path.exists(CONFIG_PATH):
            try:
                with open(CONFIG_PATH, "r") as f:
                    loaded = json.load(f)
                    if loaded.get("mode", 0) > 7:
                        loaded["mode"] = 0
                    default_cfg.update(loaded)
            except Exception:
                pass
        return default_cfg

    def _save_settings(self, data):
        os.makedirs(decky.DECKY_PLUGIN_SETTINGS_DIR, exist_ok=True)
        with open(CONFIG_PATH, "w") as f:
            json.dump(data, f)

    async def _debounced_apply(self, data):
        await asyncio.sleep(0.1)
        self._save_settings(data)
        self._apply_config(data)

    async def set_rgb(self, cfg_dict: dict):
        data = {
            "r": max(0, min(255, int(cfg_dict.get("r", 0)))),
            "g": max(0, min(255, int(cfg_dict.get("g", 180)))),
            "b": max(0, min(255, int(cfg_dict.get("b", 255)))),
            "r2": max(0, min(255, int(cfg_dict.get("r2", 255)))),
            "g2": max(0, min(255, int(cfg_dict.get("g2", 0)))),
            "b2": max(0, min(255, int(cfg_dict.get("b2", 120)))),
            "brightness": max(0, min(3, int(cfg_dict.get("brightness", 3)))),
            "mode": max(0, min(7, int(cfg_dict.get("mode", 0)))),
            "speed": max(0, min(2, int(cfg_dict.get("speed", 1))))
        }
        if self._debounce_task and not self._debounce_task.done():
            self._debounce_task.cancel()
        self._debounce_task = asyncio.create_task(self._debounced_apply(data))
        return True

    async def get_rgb(self):
        return self._load_settings()

    async def _main(self):
        cfg = self._load_settings()
        self._apply_config(cfg)

    async def _unload(self):
        if self._anim_task and not self._anim_task.done():
            self._anim_task.cancel()
