import { unstable_cache } from "next/cache";
import QRCode from "qrcode";

export const getBitcoinWalletQr = unstable_cache(
  async (address: string) =>
    QRCode.toDataURL(`bitcoin:${address}`, {
      width: 220,
      margin: 2,
      color: { dark: "#FF5F05", light: "#0F0F0F" },
    }),
  ["bitcoin-wallet-qr"],
  { revalidate: 3600, tags: ["platform-settings"] }
);
