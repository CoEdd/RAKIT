const normalizeGenderDisplay = (value = "") => value.trim().toLowerCase();

const genderDisplayMapMs = {
	male: "lelaki",
	female: "perempuan",
	"non-binary": "non-binari",
	"prefer not to say": "lebih selesa untuk tidak berkongsi",
	transgender: "transgender",
};

const englishPack = {
	onboarding: {
		greeting: (firstQuestionPrompt) =>
			`Hello! Before we start, I'd like to know a few basic details so I can understand you better. ${firstQuestionPrompt}`,
		summary: (summaryText) => `Thanks! I've saved your details — ${summaryText}.`,
		saveError: "I ran into a problem saving that detail. Could you share it again?",
		demographics: {
			age: {
				label: "Age",
				ask: "Let's start with your age. How old are you?",
				ack: (display) => `Perfect. ${display} years old.`,
				retry: "No worries, just let me know your age in years.",
				parsePrompts: {
					invalid: "Sorry, I didn't catch that — please share your age in years.",
					range: "Could you tell me your age as a number between 1 and 120 years?",
				},
				summary: (value) => (value != null ? `${value}` : "—"),
			},
			gender: {
				label: "Gender",
				ask: "How do you identify your gender?",
				ack: (display) => `Great, ${display}.`,
				retry: "Could you tell me how you identify? For example, male, female, non-binary, or prefer not to say.",
				parsePrompts: {
					invalid:
						"Could you let me know how you identify? For example, male, female, non-binary, or prefer not to say.",
				},
				summary: (value) => value || "—",
			},
			height: {
				label: "Height",
				ask: "Next, what's your height in centimeters?",
				ack: (display) => `Thank you. ${display}.`,
				retry: "Please share your height in centimeters.",
				parsePrompts: {
					invalid: "Sorry, I didn’t quite catch that — could you share your height in centimeters?",
					range: "Please share your height in centimeters between 50 and 250 cm.",
				},
				summary: (value) => (value != null ? `${value} cm` : "—"),
			},
			weight: {
				label: "Weight",
				ask: "Lastly, what’s your current weight in kilograms?",
				ack: (display) => `All set. ${display}.`,
				retry: "Could you tell me your weight in kilograms?",
				parsePrompts: {
					invalid: "Sorry, I didn’t catch that — could you share your weight in kilograms?",
					range: "Please share your weight in kilograms between 20 and 350 kg.",
				},
				summary: (value) => (value != null ? `${value} kg` : "—"),
			},
		},
	},
	healthSurvey: {
		noneValue: "none",
		intro: "Great, thanks! Let’s quickly go over your medical background.",
		emptyPrompt:
			"Even a quick 'none' works here — could you share something so I can note it down?",
		fallbackNoDetails: "• No additional details provided.",
		summaryLabels: {
			conditions: "Conditions",
			medications: "Medications",
			familyHistory: "Family history",
			allergies: "Allergies",
		},
		questions: [
			{
				key: "conditions",
				prompt: "Do you have any chronic conditions like diabetes, high blood pressure, or asthma?",
				ack: "Thanks.",
				nextLead: "Next up —",
			},
			{
				key: "medications",
				prompt: "Are you currently taking any medications or supplements?",
				ack: "Appreciate it.",
				nextLead: "Okay, two more to go.",
			},
			{
				key: "familyHistory",
				prompt: "Any family history of conditions such as heart disease, cancer, or diabetes?",
				ack: "Noted.",
				nextLead: "Last question —",
			},
			{
				key: "allergies",
				prompt: "Do you have any known allergies — to food, medicine, or environment?",
				ack: "Thanks, that helps.",
			},
		],
		summaryMessage: (body) =>
			`Got it. Here's what I understood:\n${body}\nLet me know if anything needs correction.`,
	},
};

const malayPack = {
	onboarding: {
		greeting: (firstQuestionPrompt) =>
			`Hai! Sebelum kita mulakan, saya ingin tahu beberapa maklumat asas supaya saya boleh memahami anda dengan lebih baik. ${firstQuestionPrompt}`,
		summary: (summaryText) => `Terima kasih! Saya sudah simpan maklumat anda — ${summaryText}.`,
		saveError: "Saya menghadapi masalah menyimpan maklumat itu. Boleh kongsi sekali lagi?",
		demographics: {
			age: {
				label: "Umur",
				ask: "Mari kita mulakan dengan umur anda. Berapakah umur anda?",
				ack: (display) => `Baik, umur anda ${display} tahun.`,
				retry: "Tak mengapa, beritahu saya umur anda dalam tahun.",
				parsePrompts: {
					invalid: "Maaf, saya tak pasti dengar dengan jelas — boleh beritahu umur anda dalam tahun?",
					range: "Boleh nyatakan umur anda dengan nombor antara 1 hingga 120 tahun?",
				},
				summary: (value) => (value != null ? `${value}` : "—"),
			},
			gender: {
				label: "Jantina",
				ask: "Bagaimanakah anda mengenal pasti jantina anda?",
				ack: (display = "") => {
					const normalized = normalizeGenderDisplay(display);
					const localized =
						genderDisplayMapMs[normalized] || display || "jantina pilihan anda";
					return `Baik, ${localized}.`;
				},
				retry:
					"Boleh beritahu saya bagaimana anda mengenal pasti diri anda? Contohnya lelaki, perempuan, non-binari atau lebih selesa untuk tidak berkongsi.",
				parsePrompts: {
					invalid:
						"Boleh beritahu saya bagaimana anda mengenal pasti diri anda? Contohnya lelaki, perempuan, non-binari atau lebih selesa untuk tidak berkongsi.",
				},
				summary: (value = "") => {
					const normalized = normalizeGenderDisplay(value);
					if (!normalized) {
						return "—";
					}
					return genderDisplayMapMs[normalized] || value;
				},
			},
			height: {
				label: "Tinggi",
				ask: "Seterusnya, berapakah tinggi anda dalam sentimeter?",
				ack: (display) => `Terima kasih. ${display}.`,
				retry: "Sila berikan tinggi anda dalam sentimeter.",
				parsePrompts: {
					invalid: "Maaf, saya belum pasti — boleh beritahu tinggi anda dalam sentimeter?",
					range: "Sila berikan tinggi anda dalam sentimeter antara 50 hingga 250 cm.",
				},
				summary: (value) => (value != null ? `${value} cm` : "—"),
			},
			weight: {
				label: "Berat",
				ask: "Akhir sekali, berapakah berat badan anda sekarang dalam kilogram?",
				ack: (display) => `Semua dicatat. ${display}.`,
				retry: "Boleh beritahu saya berat badan anda dalam kilogram?",
				parsePrompts: {
					invalid: "Maaf, saya belum pasti — boleh kongsi berat badan anda dalam kilogram?",
					range: "Sila berikan berat badan anda dalam kilogram antara 20 hingga 350 kg.",
				},
				summary: (value) => (value != null ? `${value} kg` : "—"),
			},
		},
	},
	healthSurvey: {
		noneValue: "tiada",
		intro: "Baik, terima kasih! Jom kita semak ringkas latar belakang perubatan anda.",
		emptyPrompt:
			"Jawapan ringkas seperti 'tiada' pun memadai — boleh kongsi sesuatu supaya saya dapat catat?",
		fallbackNoDetails: "• Tiada butiran tambahan diberikan.",
		summaryLabels: {
			conditions: "Keadaan kronik",
			medications: "Ubat-ubatan",
			familyHistory: "Sejarah keluarga",
			allergies: "Alergi",
		},
		questions: [
			{
				key: "conditions",
				prompt: "Adakah anda mempunyai keadaan kronik seperti kencing manis, tekanan darah tinggi, atau asma?",
				ack: "Terima kasih.",
				nextLead: "Seterusnya —",
			},
			{
				key: "medications",
				prompt: "Adakah anda sedang mengambil ubat atau suplemen sekarang?",
				ack: "Baik, saya catat.",
				nextLead: "Baik, ada dua soalan lagi.",
			},
			{
				key: "familyHistory",
				prompt: "Adakah ahli keluarga mempunyai sejarah penyakit seperti sakit jantung, kanser, atau kencing manis?",
				ack: "Difahami.",
				nextLead: "Soalan terakhir —",
			},
			{
				key: "allergies",
				prompt: "Adakah anda mempunyai alergi yang diketahui — kepada makanan, ubat, atau persekitaran?",
				ack: "Terima kasih, itu sangat membantu.",
			},
		],
		summaryMessage: (body) =>
			`Baik, ini yang saya faham:\n${body}\nBeritahu saya jika ada yang perlu diperbetulkan.`,
	},
};

const LANGUAGE_PACKS = {
	en: englishPack,
	ms: malayPack,
};

export const getLanguagePack = (language = "en") => {
	if (!language) {
		return englishPack;
	}
	return LANGUAGE_PACKS[language] || englishPack;
};

