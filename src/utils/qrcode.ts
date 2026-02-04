import QRCode from 'qrcode';

export const generateQRCode = async (text: string, size: number = 1024): Promise<string> => {
  try {
    const qrDataUrl = await QRCode.toDataURL(text, {
      width: size,
      margin: 2,
      color: {
        dark: '#6B4423', // Couleur marron pour ressembler à l'image de référence
        light: '#FFFFFF'
      },
      errorCorrectionLevel: 'H'
    });
    return qrDataUrl;
  } catch (error) {
        return '';
  }
};
