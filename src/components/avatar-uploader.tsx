"use client";

import Link from "next/link";
import { useRef, useState, type ChangeEvent } from "react";
import { Camera, ChevronLeft, RotateCcw, Settings } from "lucide-react";
import { useLocale } from "@/i18n/provider";
import { showToast } from "@/components/ui-toast";
import { UserAvatar, saveUserAvatar, useUserAvatar } from "@/components/user-avatar";
import styles from "@/components/account.module.css";

async function cropAvatarImage(file: File, width: number, height: number): Promise<string> {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");

  const dataUrl = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Read error"));
    reader.readAsDataURL(file);
  });

  const img = await new Promise<HTMLImageElement>((resolve, reject) => {
    const el = new window.Image();
    el.onload = () => resolve(el);
    el.onerror = () => reject(new Error("Image decode error"));
    el.src = dataUrl;
  });

  const srcW = img.naturalWidth || img.width;
  const srcH = img.naturalHeight || img.height;
  const targetRatio = width / height;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > targetRatio) {
    sw = srcH * targetRatio;
    sx = (srcW - sw) / 2;
  } else {
    sh = srcW / targetRatio;
    sy = (srcH - sh) / 2;
  }

  ctx.drawImage(img, sx, sy, sw, sh, 0, 0, width, height);

  const webp = canvas.toDataURL("image/webp", 0.88);
  if (webp.startsWith("data:image/webp")) return webp;
  return canvas.toDataURL("image/jpeg", 0.88);
}

export function AvatarUploader({
  compact = false,
  variant,
}: {
  compact?: boolean;
  variant?: "compact" | "card" | "cover";
}) {
  const { tr } = useLocale();
  const customAvatar = useUserAvatar();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);

  const mode = variant ?? (compact ? "compact" : "card");

  async function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || !file.type.startsWith("image/")) {
      showToast(tr("Выберите файл изображения (JPG, PNG или WebP)"));
      return;
    }
    setBusy(true);
    try {
      const processed = await cropAvatarImage(file, 512, 512);
      saveUserAvatar(processed);
      showToast(tr("Фото профиля обновлено"));
    } catch {
      showToast(tr("Не удалось обработать изображение"));
    } finally {
      setBusy(false);
    }
  }

  function resetAvatar() {
    saveUserAvatar(null);
    showToast(tr("Установлен стандартный аватар"));
  }

  if (mode === "cover") {
    return (
      <div className={styles.profileCoverBanner}>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={tr("Загрузить фото профиля")}
          onChange={onFileChange}
        />
        <UserAvatar size={720} className={styles.profileCoverPhoto} alt={tr("Фото профиля")} />
        <div className={styles.profileCoverScrim} aria-hidden="true" />
        <div className={styles.profileCoverActions}>
          <Link href="/" className={styles.profileCoverIconBtn} aria-label={tr("На главную")}>
            <ChevronLeft size={20} aria-hidden="true" />
          </Link>
          <div className={styles.profileCoverRight}>
            <button
              type="button"
              className={styles.profileCoverIconBtn}
              disabled={busy}
              onClick={() => inputRef.current?.click()}
              aria-label={tr("Изменить фото профиля")}
              title={tr("Изменить фото профиля")}
            >
              <Camera size={18} aria-hidden="true" />
            </button>
            {customAvatar && (
              <button
                type="button"
                className={styles.profileCoverIconBtn}
                disabled={busy}
                onClick={resetAvatar}
                aria-label={tr("Сбросить")}
                title={tr("Сбросить")}
              >
                <RotateCcw size={17} aria-hidden="true" />
              </button>
            )}
            <Link
              href="/account/profile"
              className={styles.profileCoverIconBtn}
              aria-label={tr("Настройки")}
            >
              <Settings size={18} aria-hidden="true" />
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (mode === "compact") {
    return (
      <div className={styles.avatarCompactWrap}>
        <input
          ref={inputRef}
          type="file"
          accept="image/*"
          className="sr-only"
          aria-label={tr("Загрузить фото профиля")}
          onChange={onFileChange}
        />
        <button
          type="button"
          className={styles.avatarCompactBtn}
          disabled={busy}
          onClick={() => inputRef.current?.click()}
          aria-label={tr("Изменить фото профиля")}
          title={tr("Изменить фото профиля")}
        >
          <UserAvatar size={64} className={styles.avatarCircleImg} alt={tr("Фото профиля")} />
          <span className={styles.avatarCamBadge} aria-hidden="true">
            <Camera size={13} />
          </span>
        </button>
      </div>
    );
  }

  return (
    <section className={styles.avatarSettingsCard} aria-label={tr("Фото профиля")}>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label={tr("Загрузить фото профиля")}
        onChange={onFileChange}
      />
      <div className={styles.avatarSettingsLeft}>
        <UserAvatar size={68} className={styles.avatarCircleImg} alt={tr("Фото профиля")} />
        <div>
          <strong>{tr("Аватар профиля")}</strong>
          <span>{tr("Отображается в личном кабинете и мобильном профиле")}</span>
        </div>
      </div>
      <div className={styles.avatarSettingsActions}>
        <button
          type="button"
          className="button button-primary"
          disabled={busy}
          onClick={() => inputRef.current?.click()}
        >
          <Camera size={16} aria-hidden="true" />
          {tr(customAvatar ? "Заменить фото" : "Загрузить фото")}
        </button>
        {customAvatar && (
          <button
            type="button"
            className="button button-secondary"
            disabled={busy}
            onClick={resetAvatar}
          >
            <RotateCcw size={15} aria-hidden="true" />
            {tr("Сбросить")}
          </button>
        )}
      </div>
    </section>
  );
}
