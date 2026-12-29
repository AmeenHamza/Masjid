import type { ContentValues } from '@/features/home-content/parts';

/**
 * Shown on Previews and developers' computers while a part is still empty, so
 * its design can be judged. Every text says that it is a sample, and no number
 * looks like a real account. Never used in Production and never stored.
 */
export const SAMPLE_CONTENT: Record<'madrasa' | 'history' | 'services' | 'donate', ContentValues> = {
  madrasa: {
    textEn: 'Sample text. The masjid will write here what children learn at the madrasa, who teaches them and when the classes are.',
    textUr: 'نمونہ متن۔ مسجد یہاں لکھے گی کہ مدرسے میں بچے کیا سیکھتے ہیں، کون پڑھاتا ہے اور کلاسیں کب ہوتی ہیں۔',
    imageUrl: '/sample/sample-madrasa.jpg'
  },
  history: {
    textEn: 'Sample text. A short history will stand here: who gave the land, who laid the foundation stone, and how the building grew.',
    textUr: 'نمونہ متن۔ یہاں مختصر تاریخ لکھی جائے گی: زمین کس نے دی، سنگِ بنیاد کس نے رکھا اور عمارت کیسے مکمل ہوئی۔',
    imageUrl: '/sample/sample-foundation-stone.jpg',
    event1Year: '1', event1En: 'Sample: the foundation stone', event1Ur: 'نمونہ: سنگِ بنیاد',
    event2Year: '2', event2En: 'Sample: the first prayer', event2Ur: 'نمونہ: پہلی نماز',
    event3Year: '3', event3En: 'Sample: the madrasa opens', event3Ur: 'نمونہ: مدرسے کا آغاز',
    event4Year: '4', event4En: 'Sample: the newest work', event4Ur: 'نمونہ: تازہ ترین کام'
  },
  services: {
    prayersEn: 'Sample text about the daily prayers and Juma.', prayersUr: 'پنج وقتہ نماز اور جمعہ کے بارے میں نمونہ متن۔',
    madrasaEn: 'Sample text about the classes for children.', madrasaUr: 'بچوں کی کلاسوں کے بارے میں نمونہ متن۔',
    nikahEn: 'Sample text about holding a nikah here.', nikahUr: 'مسجد میں نکاح کے بارے میں نمونہ متن۔',
    gatheringsEn: 'Sample text about religious gatherings.', gatheringsUr: 'دینی اجتماعات کے بارے میں نمونہ متن۔'
  },
  donate: {
    bankName: 'SAMPLE BANK', bankTitle: 'SAMPLE NAME', bankAccount: 'SAMPLE-NUMBER', bankIban: 'SAMPLE-IBAN',
    easypaisaTitle: 'SAMPLE NAME', easypaisaNumber: 'SAMPLE-NUMBER',
    jazzcashTitle: 'SAMPLE NAME', jazzcashNumber: 'SAMPLE-NUMBER'
  }
};
