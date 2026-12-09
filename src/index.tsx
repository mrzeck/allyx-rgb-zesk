import {
  PanelSection,
  PanelSectionRow,
  SliderField,
  Focusable,
  staticClasses
} from "@decky/ui";
import { callable, definePlugin } from "@decky/api";
import React, { useEffect, useRef, useState } from "react";

interface RgbConfig {
  r: number;
  g: number;
  b: number;
  r2: number;
  g2: number;
  b2: number;
  brightness: number;
  mode: number;
  speed: number;
}

const setRgb = callable<[cfg: RgbConfig], boolean>("set_rgb");
const getRgb = callable<[], RgbConfig>("get_rgb");

function hsvToRgb(h: number, s: number, v: number): [number, number, number] {
  const sNorm = s / 100;
  const vNorm = v / 100;
  const c = vNorm * sNorm;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = vNorm - c;
  let r1 = 0, g1 = 0, b1 = 0;

  if (h < 60) { r1 = c; g1 = x; b1 = 0; }
  else if (h < 120) { r1 = x; g1 = c; b1 = 0; }
  else if (h < 180) { r1 = 0; g1 = c; b1 = x; }
  else if (h < 240) { r1 = 0; g1 = x; b1 = c; }
  else if (h < 300) { r1 = x; g1 = 0; b1 = c; }
  else { r1 = c; g1 = 0; b1 = x; }

  return [
    Math.round((r1 + m) * 255),
    Math.round((g1 + m) * 255),
    Math.round((b1 + m) * 255)
  ];
}

function rgbToHsv(r: number, g: number, b: number): [number, number, number] {
  const rNorm = r / 255;
  const gNorm = g / 255;
  const bNorm = b / 255;
  const max = Math.max(rNorm, gNorm, bNorm);
  const min = Math.min(rNorm, gNorm, bNorm);
  const d = max - min;

  let h = 0;
  if (d !== 0) {
    if (max === rNorm) h = 60 * (((gNorm - bNorm) / d) % 6);
    else if (max === gNorm) h = 60 * ((bNorm - rNorm) / d + 2);
    else h = 60 * ((rNorm - gNorm) / d + 4);
  }
  if (h < 0) h += 360;

  const s = max === 0 ? 0 : (d / max) * 100;
  const v = max * 100;
  return [Math.round(h), Math.round(s), Math.round(v)];
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    "#" +
    [r, g, b]
      .map((x) => x.toString(16).padStart(2, "0").toUpperCase())
      .join("")
  );
}

const PALETTE: Array<[number, number, number]> = [
  [255, 0, 20],   [255, 65, 0],   [255, 145, 0],  [255, 220, 0],  [160, 255, 0],  [0, 255, 60],
  [0, 255, 160],  [0, 220, 255],  [0, 130, 255],  [0, 40, 255],   [110, 0, 255],  [190, 0, 255],
  [255, 0, 170],  [255, 20, 95],  [255, 110, 140],[255, 180, 120],[150, 255, 190],[130, 210, 255],
  [180, 150, 255],[255, 255, 255],[210, 225, 255],[255, 235, 190],[255, 90, 90],  [40, 255, 210]
];

const DUAL_PRESETS: Array<{ c1: [number, number, number]; c2: [number, number, number] }> = [
  { c1: [0, 220, 255], c2: [255, 0, 140] },
  { c1: [255, 0, 20],  c2: [255, 255, 255] },
  { c1: [0, 130, 255], c2: [255, 95, 0] },
  { c1: [170, 0, 255], c2: [0, 255, 90] }
];

const MODES = [
  { id: 0, label: "1 Màu tĩnh" },
  { id: 1, label: "Trái / Phải" },
  { id: 2, label: "Đan chéo" },
  { id: 3, label: "Chuyển nhịp" },
  { id: 4, label: "Nhịp thở" },
  { id: 5, label: "Nhấp nháy" },
  { id: 6, label: "Cầu vồng" },
  { id: 7, label: "Đa sắc" }
];

const SPEED_LABELS = ["Chậm", "Vừa", "Nhanh"];

function Content() {
  const [cfg, setCfg] = useState<RgbConfig>({
    r: 0, g: 220, b: 255,
    r2: 255, g2: 0, b2: 140,
    brightness: 3, mode: 1, speed: 1
  });
  const [editingSlot, setEditingSlot] = useState<1 | 2>(1);
  const [hsv, setHsv] = useState<[number, number, number]>([192, 100, 100]);

  const cfgRef = useRef<RgbConfig>(cfg);
  const boxRef = useRef<HTMLDivElement>(null);
  const isDraggingRef = useRef(false);

  useEffect(() => {
    getRgb().then((loaded) => {
      if (loaded) {
        const merged = { ...cfgRef.current, ...loaded };
        cfgRef.current = merged;
        setCfg(merged);
        setHsv(rgbToHsv(merged.r, merged.g, merged.b));
      }
    });
  }, []);

  const isDualMode = cfg.mode === 1 || cfg.mode === 2 || cfg.mode === 3;
  const isRainbowMode = cfg.mode === 6 || cfg.mode === 7;

  const updateState = (patch: Partial<RgbConfig>, isColorAction: boolean = false) => {
    const prev = cfgRef.current;
    let nextMode = patch.mode !== undefined ? patch.mode : prev.mode;

    if (isColorAction && (nextMode === 6 || nextMode === 7)) {
      nextMode = 0;
    }

    const next: RgbConfig = {
      ...prev,
      ...patch,
      mode: nextMode
    };

    cfgRef.current = next;
    setCfg(next);
    setRgb(next);
  };

  const applyHsv = (nh: number, ns: number, nv: number) => {
    setHsv([nh, ns, nv]);
    const [nr, ng, nb] = hsvToRgb(nh, ns, nv);
    const bright = cfgRef.current.brightness === 0 ? 3 : cfgRef.current.brightness;

    if (isDualMode && editingSlot === 2) {
      updateState({ r2: nr, g2: ng, b2: nb, brightness: bright }, true);
    } else {
      updateState({ r: nr, g: ng, b: nb, brightness: bright }, true);
    }
  };

  const setExactRgb = (nr: number, ng: number, nb: number) => {
    setHsv(rgbToHsv(nr, ng, nb));
    const bright = cfgRef.current.brightness === 0 ? 3 : cfgRef.current.brightness;
    if (isDualMode && editingSlot === 2) {
      updateState({ r2: nr, g2: ng, b2: nb, brightness: bright }, true);
    } else {
      updateState({ r: nr, g: ng, b: nb, brightness: bright }, true);
    }
  };

  const handleBoxPointer = (clientX: number, clientY: number) => {
    if (!boxRef.current) return;
    const rect = boxRef.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(rect.width, clientX - rect.left));
    const y = Math.max(0, Math.min(rect.height, clientY - rect.top));
    const s = Math.round((x / rect.width) * 100);
    const v = Math.round(100 - (y / rect.height) * 100);
    applyHsv(hsv[0], s, v);
  };

  const switchSlot = (slot: 1 | 2) => {
    setEditingSlot(slot);
    if (slot === 1) {
      setHsv(rgbToHsv(cfgRef.current.r, cfgRef.current.g, cfgRef.current.b));
    } else {
      setHsv(rgbToHsv(cfgRef.current.r2, cfgRef.current.g2, cfgRef.current.b2));
    }
  };

  const activeR = isDualMode && editingSlot === 2 ? cfg.r2 : cfg.r;
  const activeG = isDualMode && editingSlot === 2 ? cfg.g2 : cfg.g;
  const activeB = isDualMode && editingSlot === 2 ? cfg.b2 : cfg.b;
  const hexCode = rgbToHex(activeR, activeG, activeB);
  const hasSpeed = cfg.mode >= 3;

  return (
    <>
      <PanelSection title="Hiệu ứng">
        <PanelSectionRow>
          <SliderField
            label="Độ sáng"
            value={cfg.brightness}
            min={0}
            max={3}
            step={1}
            showValue={true}
            onChange={(val) => updateState({ brightness: val })}
          />
        </PanelSectionRow>

        <PanelSectionRow>
          <Focusable
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(2, 1fr)",
              gap: "10px",
              width: "100%",
              padding: "6px 0"
            }}
          >
            {MODES.map((m) => {
              const active = cfg.mode === m.id;
              return (
                <Focusable
                  key={m.id}
                  onActivate={() => {
                    if (m.id !== 1 && m.id !== 2 && m.id !== 3) switchSlot(1);
                    updateState({ mode: m.id });
                  }}
                  onClick={() => {
                    if (m.id !== 1 && m.id !== 2 && m.id !== 3) switchSlot(1);
                    updateState({ mode: m.id });
                  }}
                  style={{
                    padding: "9px 6px",
                    borderRadius: "7px",
                    textAlign: "center",
                    fontSize: "12px",
                    fontWeight: active ? "bold" : "normal",
                    backgroundColor: active ? "#1a9fff" : "rgba(255,255,255,0.08)",
                    color: active ? "#ffffff" : "#cccccc",
                    border: active ? "1px solid #80caff" : "1px solid rgba(255,255,255,0.15)",
                    cursor: "pointer"
                  }}
                >
                  {m.label}
                </Focusable>
              );
            })}
          </Focusable>
        </PanelSectionRow>

        {hasSpeed && (
          <PanelSectionRow>
            <div style={{ width: "100%", paddingTop: "4px" }}>
              <SliderField
                label={`Tốc độ (${SPEED_LABELS[cfg.speed] || "Vừa"})`}
                value={cfg.speed}
                min={0}
                max={2}
                step={1}
                showValue={true}
                onChange={(val) => updateState({ speed: val })}
              />
            </div>
          </PanelSectionRow>
        )}
      </PanelSection>

      <PanelSection title="Màu sắc">
        {isDualMode && (
          <>
            {/* Thanh chọn kênh Màu 1 / Màu 2 giãn cách thoáng */}
            <PanelSectionRow>
              <Focusable style={{ display: "flex", gap: "12px", width: "100%", marginBottom: "10px" }}>
                <Focusable
                  onActivate={() => switchSlot(1)}
                  onClick={() => switchSlot(1)}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "7px",
                    backgroundColor: editingSlot === 1 ? "rgba(26,159,255,0.28)" : "rgba(255,255,255,0.07)",
                    border: editingSlot === 1 ? "1.5px solid #1a9fff" : "1px solid rgba(255,255,255,0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    fontSize: "12px",
                    fontWeight: editingSlot === 1 ? "bold" : "normal",
                    color: "#fff",
                    cursor: "pointer"
                  }}
                >
                  <span style={{ width: "13px", height: "13px", borderRadius: "50%", backgroundColor: `rgb(${cfg.r},${cfg.g},${cfg.b})`, border: "1.5px solid #fff" }} />
                  <span>Màu 1</span>
                </Focusable>

                <Focusable
                  onActivate={() => switchSlot(2)}
                  onClick={() => switchSlot(2)}
                  style={{
                    flex: 1,
                    padding: "8px",
                    borderRadius: "7px",
                    backgroundColor: editingSlot === 2 ? "rgba(26,159,255,0.28)" : "rgba(255,255,255,0.07)",
                    border: editingSlot === 2 ? "1.5px solid #1a9fff" : "1px solid rgba(255,255,255,0.15)",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "8px",
                    fontSize: "12px",
                    fontWeight: editingSlot === 2 ? "bold" : "normal",
                    color: "#fff",
                    cursor: "pointer"
                  }}
                >
                  <span style={{ width: "13px", height: "13px", borderRadius: "50%", backgroundColor: `rgb(${cfg.r2},${cfg.g2},${cfg.b2})`, border: "1.5px solid #fff" }} />
                  <span>Màu 2</span>
                </Focusable>
              </Focusable>
            </PanelSectionRow>

            {/* 4 cặp màu mẫu hiển thị dạng 2 vòng tròn lồng nhau */}
            <PanelSectionRow>
              <Focusable style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: "10px", width: "100%", marginBottom: "14px" }}>
                {DUAL_PRESETS.map((dp, idx) => {
                  const isActivePair =
                    cfg.r === dp.c1[0] && cfg.g === dp.c1[1] && cfg.b === dp.c1[2] &&
                    cfg.r2 === dp.c2[0] && cfg.g2 === dp.c2[1] && cfg.b2 === dp.c2[2];

                  const selectPair = () => {
                    const bright = cfgRef.current.brightness === 0 ? 3 : cfgRef.current.brightness;
                    updateState({
                      r: dp.c1[0], g: dp.c1[1], b: dp.c1[2],
                      r2: dp.c2[0], g2: dp.c2[1], b2: dp.c2[2],
                      brightness: bright
                    }, true);
                    const activeC = editingSlot === 2 ? dp.c2 : dp.c1;
                    setHsv(rgbToHsv(activeC[0], activeC[1], activeC[2]));
                  };

                  return (
                    <Focusable
                      key={idx}
                      onActivate={selectPair}
                      onClick={selectPair}
                      style={{
                        height: "34px",
                        borderRadius: "7px",
                        backgroundColor: isActivePair ? "rgba(26,159,255,0.22)" : "rgba(255,255,255,0.06)",
                        border: isActivePair ? "1.5px solid #1a9fff" : "1px solid rgba(255,255,255,0.16)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        cursor: "pointer"
                      }}
                    >
                      <div style={{ position: "relative", width: "26px", height: "16px" }}>
                        <span
                          style={{
                            position: "absolute",
                            left: 0,
                            top: 0,
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            backgroundColor: `rgb(${dp.c1.join(",")})`,
                            border: "1.5px solid rgba(255,255,255,0.85)",
                            zIndex: 1
                          }}
                        />
                        <span
                          style={{
                            position: "absolute",
                            right: 0,
                            top: 0,
                            width: "16px",
                            height: "16px",
                            borderRadius: "50%",
                            backgroundColor: `rgb(${dp.c2.join(",")})`,
                            border: "1.5px solid rgba(255,255,255,0.85)",
                            zIndex: 2
                          }}
                        />
                      </div>
                    </Focusable>
                  );
                })}
              </Focusable>
            </PanelSectionRow>
          </>
        )}

        {/* Bảng màu 2D */}
        <PanelSectionRow>
          <div
            ref={boxRef}
            onPointerDown={(e) => {
              isDraggingRef.current = true;
              e.currentTarget.setPointerCapture(e.pointerId);
              handleBoxPointer(e.clientX, e.clientY);
            }}
            onPointerMove={(e) => {
              if (isDraggingRef.current) handleBoxPointer(e.clientX, e.clientY);
            }}
            onPointerUp={() => {
              isDraggingRef.current = false;
            }}
            style={{
              position: "relative",
              width: "100%",
              height: "110px",
              borderRadius: "8px",
              backgroundColor: `hsl(${hsv[0]}, 100%, 50%)`,
              backgroundImage:
                "linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, transparent)",
              border: "1px solid rgba(255,255,255,0.3)",
              touchAction: "none",
              cursor: "crosshair",
              marginBottom: "14px"
            }}
          >
            <div
              style={{
                position: "absolute",
                left: `${hsv[1]}%`,
                top: `${100 - hsv[2]}%`,
                width: "14px",
                height: "14px",
                borderRadius: "50%",
                border: "2px solid #fff",
                boxShadow: "0 0 3px rgba(0,0,0,0.9)",
                transform: "translate(-50%, -50%)",
                pointerEvents: "none"
              }}
            />
          </div>
        </PanelSectionRow>

        {/* Thanh Hue */}
        <PanelSectionRow>
          <div style={{ width: "100%", marginBottom: "8px" }}>
            <div
              style={{
                height: "10px",
                borderRadius: "5px",
                background:
                  "linear-gradient(to right, #ff0000 0%, #ffff00 17%, #00ff00 33%, #00ffff 50%, #0000ff 67%, #ff00ff 83%, #ff0000 100%)",
                marginBottom: "4px",
                border: "1px solid rgba(255,255,255,0.25)"
              }}
            />
            <SliderField
              label="Hue"
              value={hsv[0]}
              min={0}
              max={360}
              step={3}
              showValue={false}
              onChange={(val) => applyHsv(val, hsv[1], hsv[2])}
            />
          </div>
        </PanelSectionRow>

        {/* Thanh mã HEX gọn */}
        <PanelSectionRow>
          <div
            style={{
              width: "100%",
              height: "28px",
              borderRadius: "6px",
              backgroundColor: "rgba(255,255,255,0.07)",
              border: "1px solid rgba(255,255,255,0.15)",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              padding: "0 10px",
              fontSize: "11px",
              fontFamily: "monospace",
              marginBottom: "14px"
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <span
                style={{
                  width: "14px",
                  height: "14px",
                  borderRadius: "3px",
                  backgroundColor: isRainbowMode
                    ? "transparent"
                    : `rgb(${activeR}, ${activeG}, ${activeB})`,
                  backgroundImage: isRainbowMode
                    ? "linear-gradient(45deg, #ff0040, #00ff66, #00ccff)"
                    : "none",
                  border: "1px solid #fff"
                }}
              />
              <span style={{ color: "#fff", fontWeight: "bold" }}>{hexCode}</span>
            </div>
            <span style={{ color: "#aaa" }}>{`${activeR}, ${activeG}, ${activeB}`}</span>
          </div>
        </PanelSectionRow>

        {/* Lưới 24 ô màu nhanh giãn khoảng cách */}
        <PanelSectionRow>
          <Focusable
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(6, 1fr)",
              gap: "8px",
              width: "100%",
              paddingBottom: "6px"
            }}
          >
            {PALETTE.map(([pr, pg, pb], idx) => {
              const isSelected = activeR === pr && activeG === pg && activeB === pb;
              return (
                <Focusable
                  key={idx}
                  onActivate={() => setExactRgb(pr, pg, pb)}
                  onClick={() => setExactRgb(pr, pg, pb)}
                  style={{
                    height: "24px",
                    borderRadius: "5px",
                    backgroundColor: `rgb(${pr}, ${pg}, ${pb})`,
                    border: isSelected ? "2px solid #ffffff" : "1px solid rgba(255,255,255,0.22)",
                    boxShadow: isSelected ? "0 0 6px #ffffff" : "none",
                    cursor: "pointer"
                  }}
                >
                  <div />
                </Focusable>
              );
            })}
          </Focusable>
        </PanelSectionRow>
      </PanelSection>
    </>
  );
}

export default definePlugin(() => {
  return {
    name: "AllyX-RGB",
    titleView: <div className={staticClasses.Title}>AllyX-RGB</div>,
    content: <Content />,
    icon: (
      <svg viewBox="0 0 24 24" width="1em" height="1em" fill="currentColor">
        <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
        <circle cx="12" cy="12" r="4" />
      </svg>
    )
  };
});
