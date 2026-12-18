// Pure helpers shared by the SMS composer (client) and the send action (server).

export const NAME_TOKEN = "{სახელი}";
export const SMS_MAX = 612; // ~9 Georgian parts / 4 Latin parts

// GSM-7 basic set (+ extension chars). Anything else (Georgian!) forces UCS-2.
const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;

export function smsParts(text: string): { parts: number; unicode: boolean; perPart: number } {
  const unicode = !GSM.test(text);
  const single = unicode ? 70 : 160;
  const multi = unicode ? 67 : 153;
  const len = [...text].length;
  if (len === 0) return { parts: 0, unicode, perPart: single };
  return len <= single ? { parts: 1, unicode, perPart: single } : { parts: Math.ceil(len / multi), unicode, perPart: multi };
}

export function personalize(text: string, name: string) {
  return text.split(NAME_TOKEN).join(name).replace(/\s{2,}/g, " ").trim();
}
