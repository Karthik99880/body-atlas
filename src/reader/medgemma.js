import { clearEnough, doubleCheck } from './double-check.js';

export async function readWithMedGemma(sheet, allowed, onSend) {
  if (!clearEnough(sheet)) return { ...sheet, notice: 'The picture is too unclear for MedGemma, so it wasn\'t sent. Try a sharper photo in better light.' };
  if (!(await allowed())) return sheet;
  onSend();
  try {
    const response = await fetch('/read', { method: 'POST', body: sheet.picture.blob });
    const { lines, error } = await response.json();
    if (!response.ok) throw new Error(error);
    return { ...sheet, rows: doubleCheck(lines, sheet.rows), model: true };
  } catch (error) {
    return { ...sheet, notice: `MedGemma couldn't be used, so this was read on your device instead. ${error.message}` };
  }
}
