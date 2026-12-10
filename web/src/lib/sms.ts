import { formatShortDate } from "./dates";
import type { MergedField } from "./types";

export interface SmsSegmentInfo {
  encoding: "GSM-7" | "UCS-2 (Unicode)";
  length: number;
  maxPerSegment: number;
  segments: number;
}

export function countSmsSegments(text: string): SmsSegmentInfo {
  const isAsciiGsm = /^[\u0020-\u007E\r\n]*$/.test(text);
  const length = text.length;
  if (isAsciiGsm) {
    const singleLimit = 160;
    const multiLimit = 153;
    const segments = length === 0 ? 0 : length <= singleLimit ? 1 : Math.ceil(length / multiLimit);
    return {
      encoding: "GSM-7",
      length,
      maxPerSegment: segments <= 1 ? singleLimit : multiLimit,
      segments,
    };
  }
  const singleLimit = 70;
  const multiLimit = 67;
  const segments = length === 0 ? 0 : length <= singleLimit ? 1 : Math.ceil(length / multiLimit);
  return {
    encoding: "UCS-2 (Unicode)",
    length,
    maxPerSegment: segments <= 1 ? singleLimit : multiLimit,
    segments,
  };
}

export function buildEnglishSms(field: MergedField): string {
  const weekLabel = formatShortDate(field.prediction.ripe_week_start);
  const { id } = field;
  const { village } = field.properties;
  switch (field.prediction.status) {
    case "ripe":
      return `KapniSetu: Your field ${id} at ${village} is ready for cutting in the week of ${weekLabel}. The factory fieldman will confirm cutting date shortly.`;
    case "test_now":
      return `KapniSetu: Your field ${id} at ${village} is expected to be ready for cutting in the week of ${weekLabel}. The factory will confirm with a sugar test.`;
    case "soon":
      return `KapniSetu: Your field ${id} at ${village} is approaching maturity (est. week of ${weekLabel}). Please hold irrigation before the sugar test.`;
    case "growing":
      return `KapniSetu: Your field ${id} at ${village} is still maturing (est. week of ${weekLabel}). Continue regular crop care.`;
  }
}

export function buildMarathiSms(field: MergedField): string {
  const weekLabel = formatShortDate(field.prediction.ripe_week_start);
  const { id } = field;
  const { village } = field.properties;
  switch (field.prediction.status) {
    case "ripe":
      return `कापणीसेतू: ${village} येथील तुमचे ${id} शेत ${weekLabel} च्या आठवड्यात तोडणीसाठी तयार आहे. कारखाना प्रतिनिधी लवकरच तोडणीची तारीख कळवतील.`;
    case "test_now":
      return `कापणीसेतू: ${village} येथील तुमचे ${id} शेत ${weekLabel} च्या आठवड्यात तोडणीस येण्याची शक्यता आहे. कारखाना साखर तपासणी करून खात्री करेल.`;
    case "soon":
      return `कापणीसेतू: ${village} येथील तुमचे ${id} शेत पक्वतेकडे येत आहे (अंदाजे ${weekLabel} चा आठवडा). साखर तपासणीपूर्वी पाणी देणे नियोजित ठेवा.`;
    case "growing":
      return `कापणीसेतू: ${village} येथील तुमचे ${id} शेत अद्याप वाढीच्या टप्प्यात आहे (अंदाजे ${weekLabel} चा आठवडा). नियमित पीक काळजी सुरू ठेवा.`;
  }
}
