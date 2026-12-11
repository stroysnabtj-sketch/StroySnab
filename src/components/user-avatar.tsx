"use client";

import Image from "next/image";
import { useEffect, useState } from "react";

export const DEFAULT_AVATAR_SRC = "/images/modern/avatar-default.png";
export const AVATAR_STORAGE_KEY = "stroysnab_user_avatar_v1";
export const AVATAR_EVENT = "stroysnab-avatar-updated";

export function readStoredAvatar(): string {
  if (typeof window === "undefined") return "";
  try {
    return window.localStorage.getItem(AVATAR_STORAGE_KEY) ?? "";
  } catch {
    return "";
  }
}

export function saveUserAvatar(dataUrl: string | null) {
  if (typeof window === "undefined") return;
  try {
    if (dataUrl) window.localStorage.setItem(AVATAR_STORAGE_KEY, dataUrl);
    else window.localStorage.removeItem(AVATAR_STORAGE_KEY);
    window.dispatchEvent(new Event(AVATAR_EVENT));
  } catch {
    /* ignore storage quota failures */
  }
}

export function useUserAvatar() {
  const [avatarUrl, setAvatarUrl] = useState<string>("");

  useEffect(() => {
    const sync = () => setAvatarUrl(readStoredAvatar());
    sync();
    window.addEventListener(AVATAR_EVENT, sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener(AVATAR_EVENT, sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return avatarUrl;
}

export function UserAvatar({
  size = 34,
  className = "",
  alt = "Аватар пользователя",
}: {
  size?: number;
  className?: string;
  alt?: string;
}) {
  const customAvatar = useUserAvatar();
  const isCustom = customAvatar.startsWith("data:image/");

  if (isCustom) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={customAvatar}
        alt={alt}
        width={size}
        height={size}
        className={`user-avatar-img ${className}`.trim()}
      />
    );
  }

  return (
    <Image
      src={DEFAULT_AVATAR_SRC}
      alt={alt}
      width={size}
      height={size}
      className={`user-avatar-img ${className}`.trim()}
    />
  );
}
