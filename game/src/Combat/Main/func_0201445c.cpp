#include "host.h"
#include <globaldefs.h>

#include "World/Zone3D.h"
#include "World/Zone3DTypes.h"
#include "Filesystem/FileIO.h"
#include "std_library_functions.h"
#include "Graphics/TextureArena.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"

// USA: LoadZoneTextureSet_0201445c
extern "C" ARM bool LoadZoneTextureSet_0201445c(Zone3D* zone, const void* entryData, unsigned int entrySize, const char* filePath)
{
    SafeAllocator* allocator = zone->pAllocator_68_;
    char* textureArena = (char*)zone->textureArena_50_;
    unsigned int decompressedSize;
    void* decompressed;
    Zone3D::Model3DListNode* node =
        (Zone3D::Model3DListNode*)allocator->Allocate(sizeof(Zone3D::Model3DListNode));
    Model3D* model;

    if (node) {
        model = &node->model_;
        model->Clear();
        node->filename_ = 0;
        node->pNext_ = 0;
        node->filename_ = (char*)allocator->Allocate(strlen(filePath) + 1);
        if (node->filename_) {
            strcpy((char*)node->filename_, filePath);
            node->pNext_ = zone->firstModel_418_;
            zone->firstModel_418_ = node;
            decompressed = DecompressLZ77FileIntoScratchSpace(&(*allocator), entryData, &decompressedSize);
            if (decompressed) {
                ((TextureArena*)(textureArena))->Restore();
                model->SetRawFile(decompressed, decompressedSize);
                model->ClearRawFileCache();
                model->ProcessRawFile(Model3D::TextureStagingMode_Immediate);
                ((TextureArena*)(textureArena))->Save();

                Nitro3DTextureSet* textureSet = model->GetTEX0();
                if (textureSet) {
                    zone->textureImageMemory_ += Nitro3D_GetTextureBlock1Length((const Nitro3DTextureSet*)(textureSet));
                    zone->texturePaletteMemory_ += Nitro3D_GetTextureBlock4Length((const Nitro3DTextureSet*)(textureSet));
                }
                bool hasTextureSetCopy = false;
                if (textureSet) {
                    unsigned int headerSize = textureSet->block1Offset;
                    void* textureSetCopy = allocator->Allocate(headerSize);
                    if (textureSetCopy) {
                        memcpy(textureSetCopy, textureSet, headerSize);
                        host_copy(textureSet, textureSetCopy, headerSize);
                        model->SetTEX0((Nitro3DTextureSet*)textureSetCopy);
                        hasTextureSetCopy = true;
                    }
                }
                if (!hasTextureSetCopy) {
                    model->Clear();
                }
            }
        }
    }
    return true;
}
