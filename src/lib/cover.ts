import sharp from 'sharp';

const MIN_SIZE = 1400;
const MAX_SIZE = 3000;

/** Checks a cover image against the artwork rules of Apple Podcasts. */
export const checkCover = async (path: string): Promise<void> => {
  const { width, height, format, space, hasAlpha } =
    await sharp(path).metadata();
  const problems = [
    width !== height && `is not square (${width}x${height})`,
    (width < MIN_SIZE || width > MAX_SIZE) &&
      `is not ${MIN_SIZE} to ${MAX_SIZE} px wide (${width})`,
    !path.endsWith(format === 'jpeg' ? '.jpg' : `.${format}`) &&
      `holds ${format} data, which does not match its extension`,
    space !== 'srgb' && `is not RGB (${space})`,
    hasAlpha && 'has an alpha channel',
  ].filter(Boolean);
  if (problems.length > 0) {
    throw new Error(`${path} ${problems.join(', ')}`);
  }
};
