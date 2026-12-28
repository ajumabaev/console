import { Buffer } from "buffer";
import { mnemonicToPrivateKey } from "@ton/crypto";
import {
  WalletContractV3R1,
  WalletContractV3R2,
  WalletContractV4,
  WalletContractV5R1,
} from "@ton/ton";

const root = globalThis as typeof globalThis & { Buffer?: typeof Buffer };
if (!root.Buffer) root.Buffer = Buffer;

export function maskTonAddress(value: string) {
  const raw = value.trim();
  if (!raw) return "";
  if (raw.length <= 10) return "••••••••";
  return `${raw.slice(0, 4)}…${raw.slice(-4)}`;
}

export type DerivedTonAddress = {
  version: string;
  address: string;
};

const VERSIONS = ["W5", "v4r2", "v3r2", "v3r1"] as const;

function friendly(address: { toString: (args?: { urlSafe?: boolean; bounceable?: boolean }) => string }) {
  return address.toString({ urlSafe: true, bounceable: false });
}

export async function deriveTonAddresses(mnemonic: string): Promise<DerivedTonAddress[]> {
  const words = mnemonic.trim().split(/\s+/).filter(Boolean);
  if (words.length < 12) return [];
  try {
    const key = await mnemonicToPrivateKey(words);
    const publicKey = key.publicKey;
    const contracts = [
      WalletContractV5R1.create({
        publicKey,
        walletId: {
          networkGlobalId: -239,
          context: { walletVersion: "v5r1", workchain: 0, subwalletNumber: 0 },
        },
      }),
      WalletContractV4.create({ workchain: 0, publicKey }),
      WalletContractV3R2.create({ workchain: 0, publicKey }),
      WalletContractV3R1.create({ workchain: 0, publicKey }),
    ];
    return VERSIONS.map((version, index) => ({
      version,
      address: friendly(contracts[index].address),
    }));
  } catch {
    return [];
  }
}
