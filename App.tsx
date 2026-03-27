import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import { type ImageAsset, type Folder, type AssetVariant } from './types';
import ImageGallery from './components/ImageGallery';
import ImageModal from './components/ImageModal';
import SearchBar from './components/SearchBar';
import FolderSection from './components/FolderSection'; // Restored import
import UploadButton from './components/UploadButton';
import { v4 as uuidv4 } from 'uuid';
import JSZip from 'jszip';
import { UploadIcon } from './components/icons/UploadIcon';
import { db } from './utils/db';
import { FolderIcon } from './components/icons/FolderIcon';
import { ChevronRightIcon } from './components/icons/ChevronRightIcon';
import { PlusIcon } from './components/icons/PlusIcon';
import { EditIcon } from './components/icons/EditIcon';
import { TrashIcon } from './components/icons/TrashIcon';
import { SaveIcon } from './components/icons/SaveIcon';
import { GalleryIcon } from './components/icons/GalleryIcon';
import { SettingsIcon } from './components/icons/SettingsIcon';
import { LockIcon } from './components/icons/LockIcon';
import { UnlockIcon } from './components/icons/UnlockIcon';
import { DownloadIcon } from './components/icons/DownloadIcon';

interface HeaderProps {
  title: string;
  logoUrl: string | null;
  onTitleChange: (newTitle: string) => void;
  onLogoChange: (newLogo: string | null) => void;
  onUpload: (files: FileList) => void;
  onFolderUpload: (files: FileList) => void;
  isEditor: boolean;
}

const Header: React.FC<HeaderProps> = ({
  title,
  logoUrl,
  onTitleChange,
  onLogoChange,
  onUpload,
  onFolderUpload,
  isEditor,
}) => {
  const [isEditing, setIsEditing] = useState(false);
  const [draftTitle, setDraftTitle] = useState(title);
  const logoInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!isEditing) setDraftTitle(title);
  }, [title, isEditing]);

  const handleSave = () => {
    onTitleChange(draftTitle.trim() || 'Banco de Imagens MED-Review');
    setIsEditing(false);
  };

  const handleLogoFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      const result = e.target?.result;
      if (typeof result === 'string') onLogoChange(result);
    };
    reader.onerror = () => onLogoChange(null);
    reader.readAsDataURL(file);
    event.target.value = '';
  };

  return (
    <div className="flex flex-col gap-6 pb-6 border-b border-[#342a4d]">
      <div className="flex flex-col gap-4">
        <div className="relative group h-16 w-fit">
          <div
            className={`h-full min-w-[4rem] rounded-xl overflow-hidden bg-[#2d2442] flex items-center justify-center border-2 border-[#342a4d] ${isEditor ? 'cursor-pointer hover:border-indigo-500' : ''}`}
            onClick={isEditor ? () => logoInputRef.current?.click() : undefined}
            title={isEditor ? 'Alterar logo' : undefined}
          >
            {logoUrl ? (
              <img src={logoUrl} alt={title} className="h-full w-auto object-contain p-1" />
            ) : (
              <GalleryIcon className="h-8 w-8 text-indigo-400" />
            )}
            {isEditor && (
              <div className="absolute inset-0 bg-black/60 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
                <UploadIcon className="h-6 w-6 text-white" />
              </div>
            )}
          </div>
          <input type="file" ref={logoInputRef} onChange={handleLogoFileChange} className="hidden" accept="image/*" />
        </div>

        <div className="flex items-start justify-between gap-2">
          {isEditing ? (
            <div className="flex-grow">
              <textarea
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                className="w-full bg-[#190f2e] text-white rounded p-2 text-lg font-bold resize-none focus:outline-none focus:ring-2 focus:ring-indigo-500 border border-[#342a4d]"
                rows={2}
              />
              <div className="flex gap-2 mt-2">
                <button onClick={handleSave} className="p-1 text-green-400 hover:bg-[#342a4d] rounded">
                  <SaveIcon className="h-5 w-5" />
                </button>
              </div>
            </div>
          ) : (
            <h1 className="text-xl font-bold text-gray-100 leading-tight break-words">{title}</h1>
          )}

          {isEditor && !isEditing && (
            <button onClick={() => setIsEditing(true)} className="text-gray-500 hover:text-white mt-1">
              <EditIcon className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {isEditor && (
        <div className="flex flex-col gap-3">
          <UploadButton onUpload={onUpload} onFolderUpload={onFolderUpload} />
        </div>
      )}
    </div>
  );
};

const App: React.FC = () => {
  const [images, setImages] = useState<ImageAsset[]>([]);
  const [folders, setFolders] = useState<Folder[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [selectedImage, setSelectedImage] = useState<ImageAsset | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [galleryTitle, setGalleryTitle] = useState('Banco de Imagens MED-Review');
  const [customLogo, setCustomLogo] = useState<string | null>(null);
  const [selectedFolderId, setSelectedFolderId] = useState<string | null>(null);
  const [isDownloading, setIsDownloading] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isEditor, setIsEditor] = useState(false);
  const [showAdminMenu, setShowAdminMenu] = useState(false);
  
  // Folder editing states
  const [isCreatingFolder, setIsCreatingFolder] = useState(false);
  const [newFolderName, setNewFolderName] = useState('');
  const [isRenamingFolder, setIsRenamingFolder] = useState(false);
  const [renameFolderName, setRenameFolderName] = useState('');
  const newFolderInputRef = useRef<HTMLInputElement>(null);
  const renameFolderInputRef = useRef<HTMLInputElement>(null);


  useEffect(() => {
    const initData = async () => {
        try {
            // Migration code kept for safety
            const lsImages = localStorage.getItem('brand-assets');
            if (lsImages) {
                try {
                    const parsedImages = JSON.parse(lsImages).map((img: any) => ({
                        ...img,
                        folderId: img.folderId !== undefined ? img.folderId : null,
                        variants: img.variants || [{ id: uuidv4(), type: 'unknown', url: img.url, name: img.name }],
                        createdAt: img.createdAt || Date.now()
                    }));
                    if (parsedImages.length > 0) await db.addImages(parsedImages);
                    localStorage.removeItem('brand-assets');
                } catch (e) { console.error("Migration error", e); }
            }
            const lsFolders = localStorage.getItem('brand-folders');
            if (lsFolders) {
                try {
                    const parsedFolders = JSON.parse(lsFolders);
                    if (parsedFolders.length > 0) await db.addFolders(parsedFolders);
                    localStorage.removeItem('brand-folders');
                } catch (e) { console.error("Migration error", e); }
            }
            const lsTitle = localStorage.getItem('brand-gallery-title');
            if (lsTitle) {
                await db.saveSetting('brand-gallery-title', JSON.parse(lsTitle));
                localStorage.removeItem('brand-gallery-title');
            }
             const lsLogo = localStorage.getItem('brand-gallery-logo');
            if (lsLogo) {
                await db.saveSetting('brand-gallery-logo', JSON.parse(lsLogo));
                localStorage.removeItem('brand-gallery-logo');
            }

            // Load from DB
            const dbImages = await db.getAllImages();
            const dbFolders = await db.getAllFolders();
            const dbTitle = await db.getSetting('brand-gallery-title');
            const dbLogo = await db.getSetting('brand-gallery-logo');

            const formattedImages = dbImages.map(img => ({
                ...img,
                variants: img.variants || [{ id: uuidv4(), type: 'image/png', url: img.url, name: img.name }],
                createdAt: img.createdAt || 0
            }));
            
            const formattedFolders = dbFolders.map(f => ({
                ...f,
                parentId: f.parentId || null
            }));

            setImages(formattedImages);
            setFolders(formattedFolders);
            if (dbTitle) setGalleryTitle(dbTitle);
            if (dbLogo) setCustomLogo(dbLogo);

        } catch (error) {
            console.error("Failed to initialize data from DB", error);
        } finally {
            setIsLoading(false);
        }
    };

    initData();
  }, []);

  const handleToggleEditor = () => {
      setIsEditor(prev => !prev);
  };

  const handleTitleChange = async (newTitle: string) => {
      setGalleryTitle(newTitle);
      await db.saveSetting('brand-gallery-title', newTitle);
  };

  const handleLogoChange = async (newLogo: string | null) => {
      setCustomLogo(newLogo);
      await db.saveSetting('brand-gallery-logo', newLogo);
  };

  const isPreviewableImage = (name: string, type: string) => {
      return type.startsWith('image/') && !type.includes('tiff') && !type.includes('psd') && !type.includes('ai');
  };

  const processFilesWithPaths = useCallback((items: { file: File, path: string }[]) => {
    const knownFolders = new Map<string, Folder>();
    folders.forEach(f => {
        const key = `${f.parentId}/${f.name}`;
        knownFolders.set(key, f);
    });

    const newFoldersList: Folder[] = [];
    
    const getOrCreateFolder = (pathParts: string[]): string | null => {
        let currentParentId: string | null = selectedFolderId; 
        for (const partName of pathParts) {
            const key = `${currentParentId}/${partName}`;
            if (knownFolders.has(key)) {
                currentParentId = knownFolders.get(key)!.id;
            } else {
                const newId = uuidv4();
                const newFolder: Folder = { id: newId, name: partName, parentId: currentParentId };
                newFoldersList.push(newFolder);
                knownFolders.set(key, newFolder);
                currentParentId = newId;
            }
        }
        return currentParentId;
    };

    const promises = items.map(({ file, path }) => {
        return new Promise<{ asset: ImageAsset | null, variant: AssetVariant, folderId: string | null, isNewAsset: boolean }>((resolve) => {
            if (file.name.startsWith('.') || path.includes('/.')) {
                resolve({ asset: null, variant: {} as any, folderId: null, isNewAsset: false });
                return;
            }
            const extension = file.name.split('.').pop()?.toLowerCase();
            const type = file.type || `application/${extension}`;
            const reader = new FileReader();
            reader.onload = (e) => {
                const result = e.target?.result;
                if (typeof result === 'string') {
                    const parts = path.split('/');
                    let folderId: string | null = selectedFolderId;
                    if (parts.length > 1) {
                        parts.pop(); 
                        folderId = getOrCreateFolder(parts);
                    }
                    const lastDotIndex = file.name.lastIndexOf('.');
                    const baseName = lastDotIndex !== -1 ? file.name.substring(0, lastDotIndex) : file.name;
                    const variant: AssetVariant = { id: uuidv4(), type: type, url: result, name: file.name };
                    resolve({
                        asset: { id: uuidv4(), name: baseName, url: result, folderId: folderId, variants: [variant], createdAt: Date.now() },
                        variant, folderId, isNewAsset: true
                    });
                } else {
                    resolve({ asset: null, variant: {} as any, folderId: null, isNewAsset: false });
                }
            };
            reader.onerror = () => resolve({ asset: null, variant: {} as any, folderId: null, isNewAsset: false });
            reader.readAsDataURL(file);
        });
    });

    Promise.all(promises).then(async (results) => {
        if (newFoldersList.length > 0) {
            await db.addFolders(newFoldersList);
            setFolders(prev => [...prev, ...newFoldersList]);
        }
        const validResults = results.filter(r => r.asset !== null);
        const updatedImagesMap = new Map<string, ImageAsset>();
        images.forEach(img => updatedImagesMap.set(img.id, img));
        const findExistingAssetId = (folderId: string | null, baseName: string) => {
            for (const [id, img] of updatedImagesMap.entries()) {
                if (img.folderId === folderId && img.name === baseName) return id;
            }
            return null;
        };
        for (const res of validResults) {
            if (!res.asset) continue;
            const existingId = findExistingAssetId(res.folderId, res.asset.name);
            if (existingId) {
                const existingAsset = updatedImagesMap.get(existingId)!;
                const newVariants = [...existingAsset.variants, res.variant];
                const currentIsImage = isPreviewableImage(existingAsset.name, existingAsset.variants.find(v => v.url === existingAsset.url)?.type || '');
                const newIsImage = isPreviewableImage(res.asset.name, res.variant.type);
                let newPreviewUrl = existingAsset.url;
                if (!currentIsImage && newIsImage) newPreviewUrl = res.variant.url;
                updatedImagesMap.set(existingId, { ...existingAsset, url: newPreviewUrl, variants: newVariants, createdAt: Date.now() });
            } else {
                updatedImagesMap.set(res.asset.id, res.asset);
            }
        }
        const finalImages = Array.from(updatedImagesMap.values());
        const touchedImages = finalImages.filter(img => validResults.some(r => r.folderId === img.folderId && r.asset?.name === img.name));
        if (touchedImages.length > 0) {
            await db.addImages(touchedImages); 
            setImages(finalImages);
        }
    });
  }, [folders, selectedFolderId, images]);

  const handleImageUpload = useCallback((files: FileList) => {
    if (!isEditor) return;
    const items = Array.from(files).map(file => ({ file, path: file.name }));
    processFilesWithPaths(items);
  }, [processFilesWithPaths, isEditor]);

  const handleFolderUpload = useCallback((files: FileList) => {
    if (!isEditor) return;
    const items = Array.from(files).map(file => ({ file, path: file.webkitRelativePath || file.name }));
    processFilesWithPaths(items);
  }, [processFilesWithPaths, isEditor]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (!isEditor) return; // Disable drag if not editor
    if (!isDragging) setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    if (e.currentTarget.contains(e.relatedTarget as Node)) return;
    setIsDragging(false);
  };

  const scanFiles = async (entry: any, path: string = ''): Promise<{ file: File; path: string }[]> => {
    if (entry.isFile) {
        return new Promise((resolve) => {
            entry.file((file: File) => resolve([{ file, path: path + file.name }]));
        });
    } else if (entry.isDirectory) {
        const reader = entry.createReader();
        const entries = await new Promise<any[]>((resolve) => reader.readEntries((results: any[]) => resolve(results)));
        const promises = entries.map((e) => scanFiles(e, path + entry.name + '/'));
        const results = await Promise.all(promises);
        return results.flat();
    }
    return [];
  };

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault(); e.stopPropagation();
    setIsDragging(false);
    if (!isEditor) return; // Disable drop if not editor

    const items = e.dataTransfer.items;
    const promises: Promise<{ file: File; path: string }[]>[] = [];
    for (let i = 0; i < items.length; i++) {
        const item = items[i].webkitGetAsEntry();
        if (item) promises.push(scanFiles(item));
    }
    const results = await Promise.all(promises);
    const flatFiles = results.flat();
    if (flatFiles.length > 0) processFilesWithPaths(flatFiles);
  };

  const handleImageDelete = useCallback(async (id: string) => {
    if (!isEditor) return;
    await db.deleteImage(id);
    setImages(prevImages => prevImages.filter(image => image.id !== id));
  }, [isEditor]);

  const handleImageSelect = useCallback((image: ImageAsset) => setSelectedImage(image), []);
  const handleCloseModal = useCallback(() => setSelectedImage(null), []);

  const handleCreateFolder = async (name: string, parentId: string | null) => {
    if (!isEditor) return;
    if (name.trim()) {
        const newFolder: Folder = { id: uuidv4(), name: name.trim(), parentId: parentId };
        await db.addFolder(newFolder);
        setFolders(prev => [...prev, newFolder]);
    }
  };

  const handleRenameFolder = async () => {
      if (!isEditor) return;
      if (selectedFolderId && renameFolderName.trim()) {
          const folder = folders.find(f => f.id === selectedFolderId);
          if (folder) {
              const updated = { ...folder, name: renameFolderName.trim() };
              await db.updateFolder(updated);
              setFolders(prev => prev.map(f => f.id === selectedFolderId ? updated : f));
          }
      }
      setIsRenamingFolder(false);
  };
  
  const handleUpdateFolder = async (id: string, newName: string) => {
      if (!isEditor) return;
      const folder = folders.find(f => f.id === id);
      if (folder) {
          const updated = { ...folder, name: newName };
          await db.updateFolder(updated);
          setFolders(prev => prev.map(f => f.id === id ? updated : f));
      }
  };

  const handleDeleteFolder = async (id: string) => {
    if (!isEditor) return;
    if (window.confirm('Tem certeza? Isso apagará a pasta, subpastas e todos os ativos contidos nelas.')) {
        const getDescendantIds = (rootId: string): string[] => {
            const children = folders.filter(f => f.parentId === rootId);
            let ids = children.map(c => c.id);
            children.forEach(c => ids = [...ids, ...getDescendantIds(c.id)]);
            return ids;
        };
        
        const foldersToDeleteIds = [id, ...getDescendantIds(id)];
        
        // Update DB
        for (const folderId of foldersToDeleteIds) await db.deleteFolder(folderId);
        
        // Update State
        setFolders(prev => prev.filter(f => !foldersToDeleteIds.includes(f.id)));
        
        const imagesToDelete = images.filter(img => img.folderId && foldersToDeleteIds.includes(img.folderId));
        if (imagesToDelete.length > 0) {
            for (const img of imagesToDelete) await db.deleteImage(img.id);
            setImages(prev => prev.filter(img => !img.folderId || !foldersToDeleteIds.includes(img.folderId)));
        }

        // Fix Navigation if we are inside a deleted folder or one of its descendants
        if (selectedFolderId && foldersToDeleteIds.includes(selectedFolderId)) {
            // Find the parent of the root folder being deleted to navigate back safely
            const deletedFolderRoot = folders.find(f => f.id === id);
            setSelectedFolderId(deletedFolderRoot?.parentId || null);
        }
    }
  };

  const handleMoveImageToFolder = async (imageId: string, folderId: string | null) => {
    if (!isEditor) return;
    const img = images.find(i => i.id === imageId);
    if (img) {
        const updatedImg = { ...img, folderId };
        await db.updateImage(updatedImg);
        setImages(prevImages => prevImages.map(image => image.id === imageId ? updatedImg : image));
    }
  };

  const handleFolderMove = async (folderId: string, targetParentId: string | null) => {
    if (!isEditor) return;
    const folder = folders.find(f => f.id === folderId);
    if (folder) {
        const updated = { ...folder, parentId: targetParentId };
        await db.updateFolder(updated);
        setFolders(prev => prev.map(f => f.id === folderId ? updated : f));
    }
  };


  const imagesInView = useMemo(() => {
    const getDescendantFolderIds = (rootId: string | null): Set<string | null> => {
        const ids = new Set<string | null>();
        ids.add(rootId);
        const children = folders.filter(f => f.parentId === rootId);
        children.forEach(child => {
            const descendantIds = getDescendantFolderIds(child.id);
            descendantIds.forEach(id => ids.add(id));
        });
        return ids;
    };
    const relevantIds = getDescendantFolderIds(selectedFolderId);
    return images.filter(image => relevantIds.has(image.folderId));
  }, [images, selectedFolderId, folders]);

  const filteredImages = useMemo(() => {
    let result = imagesInView;
    if (searchQuery) {
      result = result.filter(image => image.name.toLowerCase().includes(searchQuery.toLowerCase()));
    }
    return [...result].sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
  }, [imagesInView, searchQuery]);


  // Helper for downloading images from a specific folder (recursive)
  const downloadImages = useCallback(async (imagesToDownload: ImageAsset[], rootFolderName: string) => {
      setIsDownloading(true);
      try {
          const zip = new JSZip();
          const nameCount: Record<string, number> = {};
          
          imagesToDownload.forEach(image => {
              image.variants.forEach(variant => {
                  let fileName = variant.name;
                  if (nameCount[fileName]) {
                      const lastDot = fileName.lastIndexOf('.');
                      const name = lastDot !== -1 ? fileName.substring(0, lastDot) : fileName;
                      const ext = lastDot !== -1 ? fileName.substring(lastDot) : '';
                      fileName = `${name} (${nameCount[variant.name]})${ext}`;
                      nameCount[variant.name]++;
                  } else {
                      nameCount[variant.name] = 1;
                  }
                  const parts = variant.url.split(',');
                  if (parts.length === 2) zip.file(fileName, parts[1], { base64: true });
              });
          });
          const content = await zip.generateAsync({ type: 'blob' });
          const url = window.URL.createObjectURL(content);
          const a = document.createElement('a');
          a.href = url;
          a.download = `${rootFolderName}.zip`;
          document.body.appendChild(a);
          a.click();
          window.URL.revokeObjectURL(url);
          document.body.removeChild(a);
      } catch (error) {
          console.error("Failed to create zip file", error);
          alert("Ocorreu um erro ao gerar o arquivo zip.");
      } finally {
          setIsDownloading(false);
      }
  }, []);

  // Download logic for "Download All" (Admin/Global)
  const handleDownloadAll = useCallback(async () => {
    if (images.length === 0) {
      alert("Não há imagens para baixar.");
      return;
    }
    // Download ALL images in the system
    downloadImages(images, 'brand-assets-complete-backup');
  }, [images, downloadImages]);
  
  // Download logic for any specific folder (used in sidebar)
  const handleDownloadFolder = useCallback(async (folderId: string | null) => {
     // Find folder name
     const folderName = folderId ? folders.find(f => f.id === folderId)?.name || 'folder' : 'Todos os Ativos';
     
     // Find relevant images (recursive)
     const getDescendantIds = (rootId: string | null): Set<string | null> => {
        const ids = new Set<string | null>();
        ids.add(rootId);
        const children = folders.filter(f => f.parentId === rootId);
        children.forEach(child => {
            const descendantIds = getDescendantIds(child.id);
            descendantIds.forEach(id => ids.add(id));
        });
        return ids;
    };
    const relevantIds = getDescendantIds(folderId);
    const imagesToDownload = images.filter(image => relevantIds.has(image.folderId));

     if (imagesToDownload.length === 0) {
         alert("Esta pasta está vazia.");
         return;
     }
     downloadImages(imagesToDownload, folderName);
  }, [folders, images, downloadImages]);


  useEffect(() => {
      if (isCreatingFolder) newFolderInputRef.current?.focus();
  }, [isCreatingFolder]);

  useEffect(() => {
    if (isRenamingFolder) renameFolderInputRef.current?.focus();
  }, [isRenamingFolder]);

  // Breadcrumb Logic
  const folderPath = useMemo(() => {
    if (!selectedFolderId) return [];
    const path: Folder[] = [];
    let current = folders.find(f => f.id === selectedFolderId);
    while (current) {
        path.unshift(current);
        if (current.parentId) {
            current = folders.find(f => f.id === current.parentId);
        } else {
            current = undefined;
        }
    }
    return path;
  }, [selectedFolderId, folders]);


  return (
    <div 
      className="flex h-screen overflow-hidden bg-[#190f2e] text-white relative"
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
      onClick={() => setShowAdminMenu(false)}
    >
      {isDragging && isEditor && (
        <div className="fixed inset-0 z-50 bg-[#2d2442]/90 backdrop-blur-sm flex items-center justify-center pointer-events-none border-4 border-indigo-500 border-dashed m-4 rounded-xl">
          <div className="text-center animate-bounce">
            <UploadIcon className="h-20 w-20 mx-auto text-white mb-4" />
            <h2 className="text-3xl font-bold text-white">Solte para fazer upload</h2>
          </div>
        </div>
      )}

      {/* Sidebar - Fixed Width - Restored Layout */}
      <aside className="w-72 bg-[#231a38] border-r border-[#342a4d] flex flex-col flex-shrink-0 z-20 hidden md:flex">
        <div className="flex flex-col h-full overflow-hidden">
           
           <div className="p-4 flex-shrink-0">
                {/* Header */}
                <div className="mb-4">
                        <Header 
                                title={galleryTitle}
                                logoUrl={customLogo}
                                onTitleChange={handleTitleChange}
                                onLogoChange={handleLogoChange}
                                onUpload={handleImageUpload}
                                onFolderUpload={handleFolderUpload}
                                isEditor={isEditor}
                            />
                </div>
                    
                {/* Search */}
                <div className="mb-2">
                    <SearchBar searchQuery={searchQuery} onSearchChange={setSearchQuery} />
                </div>
           </div>

            {/* Folder Tree restored */}
            <div className="flex-grow overflow-hidden flex flex-col px-4">
                <FolderSection
                    folders={folders}
                    selectedFolderId={selectedFolderId}
                    onSelectFolder={setSelectedFolderId}
                    onCreateFolder={handleCreateFolder}
                    onUpdateFolder={handleUpdateFolder}
                    onDeleteFolder={handleDeleteFolder}
                    onImageDrop={handleMoveImageToFolder}
                    onFolderMove={handleFolderMove}
                    onDownloadFolder={handleDownloadFolder}
                    isEditor={isEditor}
                />
            </div>
            
            {/* Discreet Sidebar Footer */}
            <div className="flex-shrink-0 p-4 border-t border-[#342a4d] bg-[#231a38] relative">
                <button 
                    onClick={(e) => {
                        e.stopPropagation();
                        setShowAdminMenu(!showAdminMenu);
                    }}
                    className="p-2 text-gray-400 hover:text-white hover:bg-[#342a4d] rounded-full transition-all"
                    title="Configurações"
                >
                    <SettingsIcon className="w-5 h-5 opacity-50 hover:opacity-100" />
                </button>
                
                {/* Popup Menu */}
                {showAdminMenu && (
                    <div 
                        className="absolute bottom-full left-4 mb-2 w-56 bg-[#2d2442] border border-[#453a5f] rounded-lg shadow-xl p-2 z-50 flex flex-col gap-1"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <div className="flex items-center justify-between px-3 py-2 rounded hover:bg-[#342a4d] cursor-pointer" onClick={handleToggleEditor}>
                             <span className="text-sm font-medium text-gray-200">Modo Edição</span>
                             {isEditor ? <UnlockIcon className="w-4 h-4 text-indigo-400" /> : <LockIcon className="w-4 h-4 text-gray-400" />}
                        </div>
                        
                        <div className="h-px bg-[#453a5f] my-1"></div>
                        
                        <button 
                            onClick={handleDownloadAll}
                            disabled={isDownloading}
                            className="flex items-center gap-2 px-3 py-2 text-sm text-left text-gray-200 hover:bg-[#342a4d] rounded w-full disabled:opacity-50"
                        >
                            <DownloadIcon className="w-4 h-4" />
                            <span>Baixar Backup Completo</span>
                        </button>
                    </div>
                )}
            </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0 overflow-hidden bg-[#190f2e]">
        <div className="flex-1 overflow-y-auto p-4 sm:p-6 md:p-8">
            <div className="max-w-7xl mx-auto">
                
                {/* Large Breadcrumb Navigation (The "Bigger Breadcrumb") */}
                <div className="flex items-center flex-wrap gap-y-2 mb-8 select-none">
                    <button 
                        onClick={() => setSelectedFolderId(null)}
                        disabled={selectedFolderId === null}
                        className={`text-2xl md:text-3xl font-bold transition-colors ${selectedFolderId === null ? 'text-white cursor-default' : 'text-gray-500 hover:text-gray-300 cursor-pointer'}`}
                    >
                        Todos os Ativos
                    </button>
                    
                    {folderPath.map((folder, index) => {
                        const isLast = index === folderPath.length - 1;
                        return (
                            <React.Fragment key={folder.id}>
                                <ChevronRightIcon className="w-8 h-8 text-gray-600 mx-2" />
                                {isLast && isRenamingFolder && isEditor ? (
                                     <div className="flex items-center gap-2">
                                        <input 
                                            ref={renameFolderInputRef}
                                            type="text" 
                                            value={renameFolderName}
                                            onChange={(e) => setRenameFolderName(e.target.value)}
                                            onKeyDown={(e) => {
                                                if (e.key === 'Enter') handleRenameFolder();
                                                if (e.key === 'Escape') setIsRenamingFolder(false);
                                            }}
                                            className="bg-[#231a38] border border-indigo-500 rounded px-2 text-2xl md:text-3xl font-bold text-white focus:outline-none min-w-[200px]"
                                            autoFocus
                                        />
                                        <button onClick={handleRenameFolder} className="p-1 hover:text-green-400"><SaveIcon className="h-6 w-6"/></button>
                                     </div>
                                ) : (
                                    <div className="flex items-center gap-3 group/title">
                                        <span 
                                            onClick={() => !isLast && setSelectedFolderId(folder.id)}
                                            className={`text-2xl md:text-3xl font-bold transition-colors ${isLast ? 'text-white' : 'text-gray-500 hover:text-gray-300 cursor-pointer'}`}
                                        >
                                            {folder.name}
                                        </span>
                                        {isLast && isEditor && (
                                            <div className="flex items-center opacity-0 group-hover/title:opacity-100 transition-opacity gap-2">
                                                 <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        setRenameFolderName(folder.name);
                                                        setIsRenamingFolder(true);
                                                    }}
                                                    className="text-gray-500 hover:text-white p-1"
                                                    title="Renomear"
                                                >
                                                    <EditIcon className="h-5 w-5" />
                                                </button>
                                                <button 
                                                    onClick={(e) => {
                                                        e.stopPropagation();
                                                        handleDeleteFolder(folder.id);
                                                    }}
                                                    className="text-gray-500 hover:text-red-400 p-1"
                                                    title="Excluir Pasta"
                                                >
                                                    <TrashIcon className="h-5 w-5" />
                                                </button>
                                            </div>
                                        )}
                                    </div>
                                )}
                            </React.Fragment>
                        );
                    })}
                </div>

                <div className="flex items-center justify-between mb-4">
                     <h3 className="text-xs font-bold text-gray-500 uppercase tracking-wider flex items-center gap-2">
                        Arquivos
                     </h3>
                     <span className="text-xs text-gray-400 bg-[#231a38] px-2 py-1 rounded-full">{filteredImages.length}</span>
                </div>

                <ImageGallery 
                    images={filteredImages} 
                    onDelete={handleImageDelete}
                    onSelect={handleImageSelect}
                    isLoading={isLoading}
                    totalImageCount={images.length}
                    isEditor={isEditor}
                />
            </div>
        </div>
      </main>

      {selectedImage && (
        <ImageModal 
          image={selectedImage}
          onClose={handleCloseModal}
          onDelete={handleImageDelete}
          isEditor={isEditor}
        />
      )}
    </div>
  );
};

export default App;