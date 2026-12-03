import Image from "next/image";
import styles from "./brand-mark.module.css";

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <Image
      src="/brand/stroysnab-symbol.png"
      alt=""
      width={43}
      height={34}
      className={light ? `${styles.mark} ${styles.light}` : styles.mark}
    />
  );
}
