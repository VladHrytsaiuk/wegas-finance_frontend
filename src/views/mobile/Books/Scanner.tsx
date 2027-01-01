import { useEffect, useRef, useState } from "react";
import { HiOutlinePhoto, HiXMark } from "react-icons/hi2";
import { createPortal } from "react-dom";
import styled from "styled-components";

import { readEan13 } from "./ean13";

// Сканер штрихкоду книжки. Камеру браузер дає лише на захищеній адресі; де її немає
// чи не дозволено, той самий код читаємо з фото.

const Screen = styled.div`
  position: fixed;
  inset: 0;
  z-index: 1100;
  pointer-events: auto;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: space-between;
  background: #000;
  color: #fff;
  font-family: var(--m-font);

  video {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    object-fit: cover;
  }

  header {
    position: relative;
    display: flex;
    justify-content: flex-end;
    width: 100%;
    box-sizing: border-box;
    padding: calc(env(safe-area-inset-top) + 8px) 12px 8px;
  }

  p {
    position: relative;
    max-width: 320px;
    margin: 0;
    padding: 0 20px;
    font-size: 16px;
    line-height: 1.4;
    text-align: center;
    text-wrap: balance;
    text-shadow: 0 1px 4px #000;
  }

  footer {
    position: relative;
    padding: 16px 20px calc(env(safe-area-inset-bottom) + 24px);
  }
`;

const Frame = styled.div`
  position: relative;
  width: min(84vw, 420px);
  aspect-ratio: 2;
  margin: 0 0 20px;
  border: 3px solid #fff;
  border-radius: 18px;
  box-shadow: 0 0 0 100vmax rgba(0, 0, 0, 0.45);
`;

const Close = styled.button`
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: none;
  border-radius: 22px;
  background: rgba(0, 0, 0, 0.55);
  color: #fff;
  cursor: pointer;
`;

const PhotoButton = styled.button`
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 50px;
  padding: 0 22px;
  border: none;
  border-radius: 14px;
  background: #fff;
  color: #111;
  font: inherit;
  font-size: 17px;
  font-weight: 600;
  cursor: pointer;
`;

/** Більша картинка читається довше, а смужок не додає. */
const WIDTH = 1280;

function pixels(source: CanvasImageSource, width: number, height: number, canvas: HTMLCanvasElement) {
  const scale = Math.min(1, WIDTH / Math.max(width, height));
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const context = canvas.getContext("2d", { willReadFrequently: true });
  if (!context || !canvas.width) return null;
  context.drawImage(source, 0, 0, canvas.width, canvas.height);
  return context.getImageData(0, 0, canvas.width, canvas.height);
}

const isBook = (code: string | null): code is string => !!code && /^97[89]/.test(code);

export function Scanner({ onFound, onClose }: { onFound: (isbn: string) => void; onClose: () => void }) {
  const screen = useRef<HTMLDivElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const close = useRef<HTMLButtonElement>(null);
  const [blocked, setBlocked] = useState(!navigator.mediaDevices?.getUserMedia);
  const [hint, setHint] = useState("");
  const found = useRef(onFound);
  useEffect(() => {
    found.current = onFound;
  }, [onFound]);

  useEffect(() => {
    if (!navigator.mediaDevices?.getUserMedia) return;
    let stream: MediaStream | undefined;
    let timer = 0;
    let stopped = false;
    const canvas = document.createElement("canvas");
    const stop = () => {
      stopped = true;
      window.clearTimeout(timer);
      stream?.getTracks().forEach((track) => track.stop());
    };
    const look = () => {
      const el = video.current;
      if (stopped) return;
      const image = el && el.videoWidth ? pixels(el, el.videoWidth, el.videoHeight, canvas) : null;
      const code = image && readEan13(image);
      if (isBook(code)) {
        stop();
        navigator.vibrate?.(60);
        found.current(code);
        return;
      }
      if (code) setHint("Це код товару, а не книжки. Потрібен той, що починається з 978.");
      timer = window.setTimeout(look, 120);
    };
    navigator.mediaDevices
      .getUserMedia({ audio: false, video: { facingMode: "environment", width: { ideal: 1920 }, height: { ideal: 1080 } } })
      .then(async (opened) => {
        stream = opened;
        if (stopped || !video.current) return stop();
        video.current.srcObject = opened;
        await video.current.play();
        look();
      })
      .catch(() => !stopped && setBlocked(true));
    return stop;
  }, []);

  useEffect(() => {
    // Відкрита під сканером панель вважала б дотик до нього дотиком повз себе й закрилась.
    const el = screen.current;
    const keep = (e: Event) => e.stopPropagation();
    const own = ["pointerdown", "focusin"];
    own.forEach((name) => el?.addEventListener(name, keep));
    close.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      e.stopPropagation();
      onClose();
    };
    document.addEventListener("keydown", onKey, true);
    return () => {
      own.forEach((name) => el?.removeEventListener(name, keep));
      document.removeEventListener("keydown", onKey, true);
    };
  }, [onClose]);

  const readPhoto = async (file?: File) => {
    if (!file) return;
    setHint("Читаю фото…");
    try {
      // Не через адресу blob: без мережі Safari може її не відкрити.
      const image = await createImageBitmap(file);
      const data = pixels(image, image.width, image.height, document.createElement("canvas"));
      image.close();
      const code = data && readEan13(data);
      if (isBook(code)) return onFound(code);
      setHint(code ? "Це код товару, а не книжки. Потрібен той, що починається з 978." : "Не бачу штрихкоду. Сфотографуйте його ближче й рівно.");
    } catch {
      setHint("Не вдалося відкрити фото.");
    }
  };

  return createPortal(
    <Screen ref={screen} role="dialog" aria-modal="true" aria-label="Сканер штрихкоду">
      {!blocked && <video ref={video} muted playsInline />}
      <header>
        <Close ref={close} type="button" aria-label="Закрити" onClick={onClose}>
          <HiXMark size={24} />
        </Close>
      </header>
      <div style={{ display: "grid", justifyItems: "center" }}>
        {!blocked && <Frame />}
        <p role="status">{hint || (blocked ? "Камера тут недоступна. Сфотографуйте штрихкод на звороті книжки." : "Наведіть на штрихкод на звороті книжки")}</p>
      </div>
      <footer>
        <PhotoButton type="button" onClick={() => input.current?.click()}>
          <HiOutlinePhoto size={20} aria-hidden="true" />
          З фото
        </PhotoButton>
      </footer>
      <input
        ref={input}
        type="file"
        accept="image/*"
        capture={blocked ? "environment" : undefined}
        hidden
        onChange={(e) => {
          void readPhoto(e.target.files?.[0]);
          e.target.value = "";
        }}
      />
    </Screen>,
    document.body,
  );
}
