import Image from "next/image";
import { AtomWorldEntryButton } from "@/atom-world/components/AtomWorldEntryButton";
import styles from "./page.module.css";

/**
 * Stand-in for the main site's homepage (the real site lives in mrx8384/gamenetsite).
 * Only the entry button is meant to be copied into the real site — see docs/INTEGRATION.md.
 */
export default function Home() {
  return (
    <main className={styles.main}>
      <div className={styles.box}>
        <Image src="/brand/atom-logo-256.png" alt="ATOM GAME CLUB" width={160} height={160} priority />
        <h1 className={styles.title}>ATOM GAME CLUB</h1>
        <p className={styles.note}>
          این صفحه فقط جایگزین موقت صفحهٔ اصلی سایت است. سایت اصلی تغییری نکرده و دکمهٔ زیر طبق راهنمای ادغام به آن اضافه
          می‌شود.
        </p>
        <AtomWorldEntryButton />
      </div>
    </main>
  );
}
