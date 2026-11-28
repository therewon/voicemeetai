
const months = {
  yanvar: 0,
  fevral: 1,
  mart: 2,
  aprel: 3,
  may: 4,
  iyun: 5,
  iyul: 6,
  avqust: 7,
  sentyabr: 8,
  oktyabr: 9,
  noyabr: 10,
  dekabr: 11,
};

const numberWords = {
  sifir: 0,
  sıfır: 0,
  bir: 1,
  iki: 2,
  uc: 3,
  üç: 3,
  dord: 4,
  dörd: 4,
  bes: 5,
  beş: 5,
  alti: 6,
  altı: 6,
  yeddi: 7,
  sekkiz: 8,
  doqquz: 9,
  on: 10,
  iyirmi: 20,
  otuz: 30,
  qirx: 40,
  qırx: 40,
  əlli: 50,
  elli: 50,
};

function parseSpokenTime(text) {
  // 10:30 və ya 10.30
  let match = text.match(/(?:saat\s*)?(\d{1,2})[:.](\d{2})/);

  if (match) {
    const hour = Number(match[1]);
    const minute = Number(match[2]);

    if (hour <= 23 && minute <= 59) {
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    }
  }

  // Saat on otuzda
  match = text.match(
    /(?:saat\s+)?(on|iyirmi|otuz|qirx|qırx|bir|iki|uc|üç|dord|dörd|bes|beş)\s+(otuz|on|iyirmi|qirx|qırx|əlli|elli|bir|iki|uc|üç|dord|dörd|bes|beş)(?:da|də|ta|tə)?/
  );

  if (match) {
    const hour = numberWords[match[1]];
    const minute = numberWords[match[2]];

    if (hour <= 23 && minute <= 59) {
      return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
    }
  }

  return null;
}

export function parseMeetingRequest(text) {
  const normalized = text.toLowerCase();

  const result = {
    date: null,
    time: null,
    duration: null,
    participant: null,
    platform: null,
  };

  const now = new Date();

  // Tarix
  if (normalized.includes("sabah")) {
    const date = new Date(now);
    date.setDate(date.getDate() + 1);

    result.date = date.toISOString().slice(0, 10);
  } else {
    const dateMatch = normalized.match(
      /(\d{1,2})\s+(yanvar|fevral|mart|aprel|may|iyun|iyul|avqust|sentyabr|oktyabr|noyabr|dekabr)/
    );

    if (dateMatch) {
      const day = Number(dateMatch[1]);
      const month = months[dateMatch[2]];

      const date = new Date(now.getFullYear(), month, day);

      if (
        date.getMonth() === month &&
        date.getDate() === day
      ) {
        if (
          date < new Date(now.getFullYear(), now.getMonth(), now.getDate())
        ) {
          date.setFullYear(date.getFullYear() + 1);
        }

        result.date = [
          date.getFullYear(),
          String(date.getMonth() + 1).padStart(2, "0"),
          String(date.getDate()).padStart(2, "0"),
        ].join("-");
      }
    }
  }

  // Saat
  result.time = parseSpokenTime(normalized);

  // Müddət
  const durationMatch = normalized.match(
    /(\d+)\s*(?:dəqiqə|deqiqe|minut)(?:lik)?/
  );

  if (durationMatch) {
    result.duration = Number(durationMatch[1]);
  }

  // İştirakçı
  const participantMatch =
    normalized.match(
      /\b([a-zəğıöüşç]+?)\s+(?:ilə|ile)\s+görüş/
    ) ||
    normalized.match(
      /\b([a-zəğıöüşç]+?)(?:lə|la|le)\s+görüş/
    );

  if (participantMatch) {
    result.participant =
      participantMatch[1].charAt(0).toUpperCase() +
      participantMatch[1].slice(1);
  }

  // Platforma
  if (normalized.includes("google meet")) {
    result.platform = "Google Meet";
  } else if (normalized.includes("zoom")) {
    result.platform = "Zoom";
  } else if (normalized.includes("teams")) {
    result.platform = "Microsoft Teams";
  }

  return result;
}


export function getMissingDetails(details) {
  const questions = [];

  if (!details.date) {
    questions.push("Görüş hansı tarixdə olacaq?");
  }

  if (!details.time) {
    questions.push("Görüş saat neçədə olacaq?");
  }

  if (!details.participant) {
    questions.push("Görüşdə kim iştirak edəcək?");
  }

  if (!details.duration) {
    questions.push("Görüş neçə dəqiqə davam edəcək?");
  }

  if (!details.platform) {
    questions.push("Hansı platformadan istifadə edək?");
  }

  return questions;
}


export function updateMeetingDetails(details, answer) {
  const normalized = answer.toLowerCase();

  const updatedDetails = { ...details };

  // Görüş müddətini müəyyən et
  const durationMatch = normalized.match(/(\d+)\s*(dəqiqə|deqiqe)/);

  if (durationMatch) {
    updatedDetails.duration = Number(durationMatch[1]);
  }

  // Platformanı müəyyən et
  if (normalized.includes("google meet") || normalized.includes("meet")) {
    updatedDetails.platform = "Google Meet";
  } else if (normalized.includes("zoom")) {
    updatedDetails.platform = "Zoom";
  } else if (normalized.includes("teams")) {
    updatedDetails.platform = "Microsoft Teams";
  }

  return updatedDetails;
}