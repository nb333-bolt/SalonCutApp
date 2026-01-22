
export interface Hairstyle {
  id: string;
  name: string;
  category: 'Long' | 'Short' | 'Curly' | 'Wavy';
  color: string;
  icon: string;
  // Metadata for overlay logic
  offsetY: number; 
  scale: number;
  image: string; // Placeholder for actual hair asset
}

export interface FaceTransform {
  x: number;
  y: number;
  width: number;
  height: number;
  rotation: number;
  pitch: number;
  yaw: number;
}
