
export interface AssetVariant {
  id: string;
  type: string; // MIME type or extension
  url: string; // Data URI
  name: string; // Original filename
}

export interface ImageAsset {
  id: string;
  name: string; // Base name (without extension)
  url: string; // Main preview URL (usually the image version)
  folderId: string | null;
  variants: AssetVariant[];
  createdAt: number;
}

export interface Folder {
  id: string;
  name: string;
  parentId: string | null;
}