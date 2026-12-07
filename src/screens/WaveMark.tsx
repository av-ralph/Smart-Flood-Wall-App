import { Image } from 'react-native';

/** The app's logo: the flood wall with its sensor, the water and the alert bell. Decorative beside the name. */
export function WaveMark({ size = 40 }: { size?: number }) {
  return (
    <Image source={require('../../assets/logo.png')} style={{ width: size, height: size, borderRadius: size * 0.24 }}
      accessibilityIgnoresInvertColors accessible={false} />
  );
}
