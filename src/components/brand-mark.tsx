import Image from "next/image";
import styles from "./brand-mark.module.css";

export function BrandMark({ light = false }: { light?: boolean }) {
  return (
    <Image
      src={light ? "/brand/brick-logo-dark.svg" : "/brand/brick-logo.svg"}
      alt="Stroysnab.tj"
      width={539}
      height={116}
      className={styles.mark}
    />
  );
}
