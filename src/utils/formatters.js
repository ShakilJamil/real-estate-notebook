const EN_TO_BN = {
  '0': '০',
  '1': '১',
  '2': '২',
  '3': '৩',
  '4': '৪',
  '5': '৫',
  '6': '৬',
  '7': '৭',
  '8': '৮',
  '9': '৯',
};

const BN_TO_EN = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toBanglaDigits(value) {
  return String(value ?? '').replace(/[0-9]/g, (d) => EN_TO_BN[d] || d);
}

export function toEnglishDigits(value) {
  return String(value ?? '').replace(/[০-৯]/g, (d) => BN_TO_EN[d] || d);
}

export function formatBDT(amount) {
  const num = Number(amount) || 0;
  if (num <= 0) return 'উল্লেখ নেই';
  const formatted = new Intl.NumberFormat('en-IN').format(Math.round(num));
  return `৳ ${toBanglaDigits(formatted)}`;
}

export function formatBDTShort(amount) {
  const num = Number(amount) || 0;
  if (num <= 0) return 'উল্লেখ নেই';
  if (num >= 10000000) {
    const crore = (num / 10000000).toFixed(2).replace(/\.00$/, '');
    return `${toBanglaDigits(crore)} কোটি টাকা`;
  }
  if (num >= 100000) {
    const lakh = (num / 100000).toFixed(2).replace(/\.00$/, '');
    return `${toBanglaDigits(lakh)} লক্ষ টাকা`;
  }
  if (num >= 1000) {
    const k = (num / 1000).toFixed(1).replace(/\.0$/, '');
    return `${toBanglaDigits(k)} হাজার টাকা`;
  }
  return `${toBanglaDigits(Math.round(num))} টাকা`;
}

export function cleanPhoneForLink(phone) {
  const digits = toEnglishDigits(phone).replace(/[^0-9+]/g, '');
  return digits;
}

export function getWhatsAppUrl(phone) {
  let digits = toEnglishDigits(phone).replace(/\D/g, '');
  if (!digits) return '';
  if (digits.startsWith('01')) digits = `88${digits}`;
  return `https://wa.me/${digits}`;
}

export function compressImageFile(file, maxSize = 1200, quality = 0.82) {
  return new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) {
      reject(new Error('অনুগ্রহ করে একটি সঠিক ছবি ফাইল নির্বাচন করুন।'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ছবি পড়া যায়নি।'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('ছবিটি লোড করা যায়নি।'));
      img.onload = () => {
        let { width, height } = img;
        if (width > maxSize || height > maxSize) {
          if (width >= height) {
            height = Math.round((height * maxSize) / width);
            width = maxSize;
          } else {
            width = Math.round((width * maxSize) / height);
            height = maxSize;
          }
        }
        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        resolve(dataUrl);
      };
      img.src = e.target.result;
    };
    reader.readAsDataURL(file);
  });
}
