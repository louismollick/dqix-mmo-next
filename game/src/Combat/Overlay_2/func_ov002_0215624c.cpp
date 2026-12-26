#include "host.h"
#include "Filesystem/BackgroundLoader.h"
#include "GameState/GameState.h"
#include "Memory/SafeAllocator.h"
#include <globaldefs.h>
#include "Input/Input.h"
#include "Graphics/BGLayer.h"
#include "Graphics/OBJSpriteSet.h"
#include "NitroSDK/Cache.h"
#include "Resource/PAC.h"
#include "Resource/StringList.h"

#define REGIONAL_OFFSET(jp, us) us
enum { Enum_ov002_0215624c_43 = 0x2b };

struct Struct_ov002_02155960_2;
struct Struct_ov002_0215624c_15;
struct Struct_ov002_0215624c_17;
struct Struct_ov002_0215624c_18;
struct Struct_ov002_0215624c_19;
struct Struct_ov002_0215624c_20;
struct Struct_ov002_0215624c_21;
struct Struct_ov002_0215624c_22;
struct Struct_ov002_0215624c_23;
struct Struct_ov002_0215624c_24;
struct Struct_ov002_0215624c_25;
struct Struct_ov002_0215624c_11;
struct Struct_ov002_0215624c_26;
struct Struct_0201099c_3;

extern "C" unsigned char *GetCursorTextWindow_0205d8c4(struct Struct_ov002_02155960_2 *windowManager);
extern "C" int IsTextWindowReady_0204c7cc(unsigned char *textWindow);
extern "C" void SetMenuCursorTouchedIndex_0205bc24(void *cursor, int index);
extern "C" int UpdateTextWindowManager_0205d0e0(void *windowManager, int ticks);
extern "C" int GetCursorIndex_0205d794(struct Struct_ov002_0215624c_15 *windowManager);
extern "C" void PushSubOverlay_020a1ef0(int subOverlayEntry);
extern "C" int GetResources_0200fb8c(int *gameState);
extern "C" int GetMessageWindow_020421a0(void);
extern "C" void ColorEffect_ConfigureAlphaBlend(int reg, int a, int b, int c, int d);
extern "C" void SetTextWindowBuffers_0204c7a8(struct Struct_ov002_0215624c_20 *window, SafeAllocator *allocator,
                                                                           int characterData, unsigned int screenDataSize);
extern "C" void SetTextWindowArray_0205cf78(struct Struct_ov002_0215624c_21 *windowManager,
                                                                                     struct Struct_ov002_0215624c_22 *textWindows,
                                                                                     unsigned char textWindowCapacity);
extern "C" void *memset(void *arg0, int arg1, unsigned int arg2);
extern "C" void *memcpy(void *arg0, const void *arg1, unsigned int arg2);
extern "C" void *GetWindowTile_020421b0(int tileIndex);
extern "C" void LoadToMainBG1CharacterData(const void *data, unsigned int offset, unsigned int length);
extern "C" void LoadToMainBG3CharacterData(const void *data, unsigned int offset, unsigned int length);
extern "C" void SetNextTextWindowBGLayer_0205de24(struct Struct_ov002_0215624c_11 *windowManager, unsigned char isSubScreen,
                                                                        unsigned char bgIndex);
extern "C" void LoadPartyMemberColors_020dc7e8(int destination, int partyMemberIndex);
extern "C" void OpenGoldWindow_ov002_0215bf34(char *menuBytes);
extern "C" void func_ov002_0215c028(char *arg0);
extern "C" void func_ov002_0215bba8(char *arg0);
extern "C" void ConfigureMenuCursors_ov002_02161cf0(char *menu);
extern "C" void OpenMainMenuWindow_ov002_0215c0f8(char *menu);
extern "C" void func_ov002_0215a938(char *arg0);

struct Struct_ov002_0215624c_12 {
    int unknown_0_;
    int touchCursor_4_;
};

struct Struct_ov002_0215624c_13 {
    int vramOffset_0_;
    short numTileEntries_4_;
    char unknown_6_[0x1a];
};

struct Struct_ov002_0215624c_14 {
    unsigned char layerValues_0_[3];
};

struct Struct_ov002_0216c96c {
    unsigned char unknown_0_[4];
    struct Struct_ov002_0215624c_14 bgIndices_4_;
    struct Struct_ov002_0215624c_14 priorities_7_;
};

struct Struct_ov002_0215624c_16 {
    unsigned char unknown_0_[0x1c];
    unsigned char isSubScreen_1c_0_ : 4;
    unsigned char bgIndex_1c_4_ : 4;
};

extern struct Struct_ov002_0216c96c data_ov002_0216c96c;
extern char data_ov002_0216ced4[];
extern char data_ov002_0216cee8[];
extern char data_ov002_0216cef8[];
extern char data_ov002_0216cf11[];

#define S16(off) (*(short *) (menuBytes + (off)))
#define S32(off) (*(int *) (menuBytes + (off)))
#define U8(off) (*(unsigned char *) (menuBytes + (off)))
#define REG16(a) (*(volatile unsigned short *) (a))
#define REG32(a) (*(volatile unsigned int *) (a))

// USA: UpdateFieldMenuLoad_ov002_0215624c
extern "C" ARM void UpdateFieldMenuLoad_ov002_0215624c(char *menuBytes) {
    BackgroundLoader *loader = BackgroundLoader::GetInstance();

    if (g_keyManager.TestKeysPressed(0x601)) {
        U8(REGIONAL_OFFSET(0x1af7, 0x1c2f)) = 1;
    }
    if (g_keyManager.TestKeysPressed(0x802)) {
        U8(REGIONAL_OFFSET(0x1af7, 0x1c2f))  = 0;
        S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = Enum_ov002_0215624c_43;
        if (S32(REGIONAL_OFFSET(0x1a8c, 0x1bc4)) >= 0) {
            loader->RemoveTask(S32(REGIONAL_OFFSET(0x1a8c, 0x1bc4)));
            S32(REGIONAL_OFFSET(0x1a8c, 0x1bc4)) = -1;
        }
        for (int i = 0; i < 5; i++) {
            loader->RemoveTask(((int *) (menuBytes + REGIONAL_OFFSET(0x1a6c, 0x1ba4)))[i]);
            *(int *) (menuBytes + i * 4 + REGIONAL_OFFSET(0x1a6c, 0x1ba4)) = -1;
        }
        return;
    }

    unsigned char *textWindow = GetCursorTextWindow_0205d8c4((struct Struct_ov002_02155960_2 *) (menuBytes + REGIONAL_OFFSET(0xe20, 0xec8)));
    if (textWindow != 0 && IsTextWindowReady_0204c7cc(textWindow) && !(textWindow[0xc5] & 2)) {
        SetMenuCursorTouchedIndex_0205bc24(&((struct Struct_ov002_0215624c_12 *) (menuBytes + REGIONAL_OFFSET(0xe20, 0xec8)))->touchCursor_4_, -1);
    }
    S32(REGIONAL_OFFSET(0x1a90, 0x1bc8)) = UpdateTextWindowManager_0205d0e0(menuBytes + REGIONAL_OFFSET(0xe20, 0xec8), S32(REGIONAL_OFFSET(0x1a68, 0x1ba0)));
    short previousCursorIndex   = S16(REGIONAL_OFFSET(0x1aa8, 0x1be0));
    S16(REGIONAL_OFFSET(0x1aa8, 0x1be0)) = GetCursorIndex_0205d794((struct Struct_ov002_0215624c_15 *) (menuBytes + REGIONAL_OFFSET(0xe20, 0xec8)));
    if (S32(REGIONAL_OFFSET(0x1a88, 0x1bc0)) >= 1 && previousCursorIndex != S16(REGIONAL_OFFSET(0x1aa8, 0x1be0))) {
        S32(REGIONAL_OFFSET(0x1a90, 0x1bc8)) = 1;
        int savedState   = S32(REGIONAL_OFFSET(0x1a80, 0x1bb8));
        S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = 1;
        func_ov002_0215bba8(menuBytes);
        S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = savedState;
    }

    if (S32(REGIONAL_OFFSET(0x1a88, 0x1bc0)) == 0) {
        PushSubOverlay_020a1ef0(1);
        char *gameResources     = (char *) GetResources_0200fb8c((int *) GameState::GetInstance());
        S32(REGIONAL_OFFSET(0x1a98, 0x1bd0)) = *(int *) ((char *) GetMessageWindow_020421a0() + REGIONAL_OFFSET(0x28, 0x5c));
        ((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x78c, 0x828)))->Reset();

        struct Struct_ov002_0215624c_14 bgIndices  = data_ov002_0216c96c.bgIndices_4_;
        struct Struct_ov002_0215624c_14 priorities = data_ov002_0216c96c.priorities_7_;
        struct Struct_ov002_0215624c_16 *layer;
        for (int i = 0; i < 3; i++) {
            layer = (struct Struct_ov002_0215624c_16 *) (menuBytes + REGIONAL_OFFSET(0xedc, 0xf84) + i * 0x20);
            ((BGLayer*)((unsigned char *) layer))->ConfigureTextMode(0);
            layer->isSubScreen_1c_0_ = 0;
            layer->bgIndex_1c_4_ = bgIndices.layerValues_0_[i];
            ((BGLayer*)(layer))->SetPriority(priorities.layerValues_0_[i]);
            ((BGLayer*)((struct Struct_ov002_0215624c_17 *) layer))->AllocateIndexBuffer((SafeAllocator*)((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x78c, 0x828))));
            ((BGLayer*)((struct Struct_ov002_0215624c_18 *) layer))->SetOffset(0, 0);
        }

        REG16(0x0400000a) = (REG16(0x0400000a) & 0x43) | 0x1d00;
        REG16(0x0400000c) = (REG16(0x0400000c) & 0x43) | 0x1e00;
        REG16(0x0400000e) = (REG16(0x0400000e) & 0x43) | 0x1f08;
        ColorEffect_ConfigureAlphaBlend(0x04000050, 2, 1, 10, 6);

        char *textLayer;
        for (int i = 0; i < 3; i++) {
            textLayer = menuBytes + REGIONAL_OFFSET(0xedc, 0xf84) + i * 0x20;
            ((BGLayer*)(textLayer))->SetTileInRectangle(0, 0, 0, 0x20, 0x19, 0);
            ((BGLayer*)((struct Struct_ov002_0215624c_19 *) textLayer))->CleanCacheAndUploadIndexBuffer((const void*)(0));
        }

        void *fileData = *(void **) (gameResources + 0x2c);
        if (fileData) host_canvas_palette((char*)fileData + 12, -2);
        ((BGLayer*)(menuBytes + REGIONAL_OFFSET(0xefc, 0xfa4)))->ProcessGraphicsFile((const void*)fileData, (SafeAllocator*)((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x78c, 0x828))), 0);
        ((BGLayer*)(menuBytes + REGIONAL_OFFSET(0xf1c, 0xfc4)))->ProcessGraphicsFile((const void*)fileData, (SafeAllocator*)((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x78c, 0x828))), 0);

        for (int i = 0; i < 3; i++) {
            struct Struct_ov002_0215624c_13 *characterData = (struct Struct_ov002_0215624c_13 *) (menuBytes + REGIONAL_OFFSET(0xedc, 0xf84)) + i;
            characterData->vramOffset_0_               = 0x60;
            characterData->numTileEntries_4_              = 3;
        }

        S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8)) = (int) ((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x78c, 0x828)))->Allocate(0x4400);
        for (int i = 0; i < 12; i++) {
            char *window = menuBytes + REGIONAL_OFFSET(0xf3c, 0xfe4) + i * 0xe0;
            SetTextWindowBuffers_0204c7a8((struct Struct_ov002_0215624c_20 *) window,
                                                                       (SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x78c, 0x828)), S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8)), 0x400);
            *(char **) (window + 4) = menuBytes + REGIONAL_OFFSET(0xefc, 0xfa4);
        }
        *(char **) (menuBytes + REGIONAL_OFFSET(0xeb8, 0xf60)) = menuBytes + REGIONAL_OFFSET(0xedc, 0xf84);
        U8(REGIONAL_OFFSET(0xed2, 0xf7a))                 = 3;
        SetTextWindowArray_0205cf78((struct Struct_ov002_0215624c_21 *) (menuBytes + REGIONAL_OFFSET(0xe20, 0xec8)),
                                                                             (struct Struct_ov002_0215624c_22 *) (menuBytes + REGIONAL_OFFSET(0xf3c, 0xfe4)), 12);

        char* tiles = (char*)S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8));
        const void* border = GetWindowTile_020421b0(REGIONAL_OFFSET(0x1f, 0x15));
        host_map_row(nullptr, tiles, 32, 0);
        host_map_row(nullptr, tiles + 32, 32, 0x11);
        memset(tiles, 0, 32);
        memset(tiles + 32, 0x11, 32);
        memcpy(tiles + 64, border, 32);
        CleanInvalidateCacheRange((const void*)((void *) S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8))), 0x60);
        LoadToMainBG1CharacterData((void *) S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8)), 0, 0x60);
        LoadToMainBG3CharacterData((void *) S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8)), 0, 0x60);

        for (unsigned char i = 0; i < REGIONAL_OFFSET(0x2c, 0x2b); i++) {
            ((OBJSpriteSet::Metatile*)((struct Struct_ov002_0215624c_23 *) (S32(REGIONAL_OFFSET(0x19bc, 0x1a64)) + i * 0x28)))->Reset();
        }
        ((OBJSpriteSet::List*)((struct Struct_ov002_0215624c_24 *) S32(REGIONAL_OFFSET(0x19c4, 0x1a6c))))->Reset();
        ((OBJSpriteSet*)((char *) S32(REGIONAL_OFFSET(0x19c0, 0x1a68))))->Reset();
        *(unsigned char *) (S32(REGIONAL_OFFSET(0x19c0, 0x1a68)) + 0x50) = 0;
        {
            char *spriteSet               = (char *) S32(REGIONAL_OFFSET(0x19c0, 0x1a68));
            *(int *) (spriteSet + 0x40)   = S32(REGIONAL_OFFSET(0x19bc, 0x1a64));
            *(short *) (spriteSet + 0x4c) = REGIONAL_OFFSET(0x2c, 0x2b);
        }
        *(int *) (S32(REGIONAL_OFFSET(0x19c0, 0x1a68)) + 0x3c) = S32(REGIONAL_OFFSET(0x19c4, 0x1a6c));
        memcpy((void *) S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8)), *(void **) (gameResources + 0x30), *(unsigned int *) (gameResources + 0x34));

        ((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x7dc, 0x878)))->Reset();
        for (int i = 0; i < 4; i++) {
            int length;
            void *fileName;
            void *innerFileData = GetFileInPACByIndex((void*)((struct Struct_ov002_0215624c_25 *) S32(REGIONAL_OFFSET(0x1aa0, 0x1bd8))), i, (const char**)(&fileName), (unsigned int*)(&length));
            ((OBJSpriteSet*)((void *) S32(REGIONAL_OFFSET(0x19c0, 0x1a68))))->LoadFromNitroFile((void*)(innerFileData), length, (SafeAllocator*)(menuBytes + REGIONAL_OFFSET(0x7dc, 0x878)));
        }

        S16(REGIONAL_OFFSET(0x1aa8, 0x1be0)) = 0;
        SetNextTextWindowBGLayer_0205de24((struct Struct_ov002_0215624c_11 *) (menuBytes + REGIONAL_OFFSET(0xe20, 0xec8)), 0, 2);

        if (U8(REGIONAL_OFFSET(0x22b5, 0x2485)) == 0 && U8(REGIONAL_OFFSET(0x2364, 0x253c)) == 0) {
            OpenGoldWindow_ov002_0215bf34(menuBytes);
            func_ov002_0215c028(menuBytes);
            int savedState   = S32(REGIONAL_OFFSET(0x1a80, 0x1bb8));
            S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = 1;
            ConfigureMenuCursors_ov002_02161cf0(menuBytes);
            OpenMainMenuWindow_ov002_0215c0f8(menuBytes);
            S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = savedState;
        }

        S32(REGIONAL_OFFSET(0x22ac, 0x247c)) |= 4;
        REG16(0x04000008) = (REG16(0x04000008) & ~3) | 3;
        REG16(0x0400000a) = (REG16(0x0400000a) & ~3) | 2;
        REG16(0x0400000c) = (REG16(0x0400000c) & ~3) | 1;
        REG16(0x0400000e) = (REG16(0x0400000e) & ~3);
        REG32(0x04000000) = (REG32(0x04000000) & ~0x1f00) | 0x1f00;
        UpdateTextWindowManager_0205d0e0(menuBytes + REGIONAL_OFFSET(0xe20, 0xec8), S32(REGIONAL_OFFSET(0x1a68, 0x1ba0)));
        UpdateTextWindowManager_0205d0e0(menuBytes + REGIONAL_OFFSET(0xe20, 0xec8), S32(REGIONAL_OFFSET(0x1a68, 0x1ba0)));

        if (U8(REGIONAL_OFFSET(0x22b5, 0x2485)) != 0) {
            char *gameState                 = (char *) GameState::GetInstance();
            *(short *) (gameState + 0x71dc) = 0;
            *(short *) (gameState + 0x7f58) = 0;
            *(short *) (gameState + 0x71de) = -1;
            *(short *) (gameState + 0x71e0) = -1;
        }

        S32(REGIONAL_OFFSET(0x1a6c, 0x1ba4)) = loader->QueueLoadFileInGP2(data_ov002_0216ced4, data_ov002_0216cee8, 0);
        S32(REGIONAL_OFFSET(0x1a70, 0x1ba8)) = loader->QueueLoadFileInGP2(data_ov002_0216cef8, data_ov002_0216cf11, 0);
        S32(REGIONAL_OFFSET(0x1a88, 0x1bc0))++;
    } else if (S32(REGIONAL_OFFSET(0x1a88, 0x1bc0)) == 1) {
        unsigned char loadedCount = 0;
        for (int i = 0; i < 2; i++) {
            if (loader->GetTaskStatus(*(int *) (menuBytes + i * 4 + REGIONAL_OFFSET(0x1a6c, 0x1ba4)))) {
                loadedCount++;
            }
        }
        if (loadedCount != 2) {
            return;
        }

        if (loader->GetTaskStatus(S32(REGIONAL_OFFSET(0x1a6c, 0x1ba4)))) {
            void *fileName;
            void *pac;
            unsigned int pacSize;
            int length;
            loader->GetLoadedFileByID(S32(REGIONAL_OFFSET(0x1a6c, 0x1ba4)), &pac, &pacSize);
            int fileCount = GetNumFilesInPAC((const void*)((struct Struct_ov002_0215624c_26 *) pac));
            for (unsigned char i = 0; i < REGIONAL_OFFSET(0x2c, 0x2b); i++) {
                ((OBJSpriteSet::Metatile*)((struct Struct_ov002_0215624c_23 *) (S32(REGIONAL_OFFSET(0x19bc, 0x1a64)) + i * 0x28)))->Reset();
            }
            ((OBJSpriteSet::List*)((struct Struct_ov002_0215624c_24 *) S32(REGIONAL_OFFSET(0x19c4, 0x1a6c))))->Reset();
            ((OBJSpriteSet*)((char *) S32(REGIONAL_OFFSET(0x19c0, 0x1a68))))->Reset();
            *(unsigned char *) (S32(REGIONAL_OFFSET(0x19c0, 0x1a68)) + 0x50) = 0;
            {
                char *spriteSet               = (char *) S32(REGIONAL_OFFSET(0x19c0, 0x1a68));
                *(int *) (spriteSet + 0x40)   = S32(REGIONAL_OFFSET(0x19bc, 0x1a64));
                *(short *) (spriteSet + 0x4c) = REGIONAL_OFFSET(0x2c, 0x2b);
            }
            *(int *) (S32(REGIONAL_OFFSET(0x19c0, 0x1a68)) + 0x3c) = S32(REGIONAL_OFFSET(0x19c4, 0x1a6c));
            ((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x7dc, 0x878)))->Reset();
            for (int i = 0; i < fileCount; i++) {
                void *innerFileData = GetFileInPACByIndex((void*)((struct Struct_ov002_0215624c_25 *) pac), i, (const char**)(&fileName), (unsigned int*)(&length));
                ((OBJSpriteSet*)((void *) S32(REGIONAL_OFFSET(0x19c0, 0x1a68))))->LoadFromNitroFile((void*)(innerFileData), length, (SafeAllocator*)(menuBytes + REGIONAL_OFFSET(0x7dc, 0x878)));
            }
            loader->RemoveTask(S32(REGIONAL_OFFSET(0x1a6c, 0x1ba4)));
            S32(REGIONAL_OFFSET(0x1a6c, 0x1ba4)) = -1;
        }

        if (loader->GetTaskStatus(S32(REGIONAL_OFFSET(0x1a70, 0x1ba8)))) {
            void *fileData;
            unsigned int length;
            loader->GetLoadedFileByID(S32(REGIONAL_OFFSET(0x1a70, 0x1ba8)), &fileData, &length);
            ((SafeAllocator *) (menuBytes + REGIONAL_OFFSET(0x7a0, 0x83c)))->Reset();
            ((StringList*)(menuBytes + REGIONAL_OFFSET(0x8, 0x20)))->LoadFromMemory((SafeAllocator*)(menuBytes + REGIONAL_OFFSET(0x7a0, 0x83c)), (const void*)(fileData), length);
            S32(REGIONAL_OFFSET(0x1aa4, 0x1bdc)) = ((int)((StringList*)((struct Struct_0201099c_3 *) (menuBytes + REGIONAL_OFFSET(0x8, 0x20))))->GetString(0));
            loader->RemoveTask(S32(REGIONAL_OFFSET(0x1a70, 0x1ba8)));
            S32(REGIONAL_OFFSET(0x1a70, 0x1ba8)) = -1;
        }

        if (U8(REGIONAL_OFFSET(0x22b5, 0x2485)) != 0) {
            S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = 4;
            S32(REGIONAL_OFFSET(0x1a84, 0x1bbc)) = Enum_ov002_0215624c_43;
            S32(REGIONAL_OFFSET(0x1a88, 0x1bc0)) = 0;
        } else {
            S32(REGIONAL_OFFSET(0x1a80, 0x1bb8)) = 1;
            S32(REGIONAL_OFFSET(0x1a84, 0x1bbc)) = Enum_ov002_0215624c_43;
            S32(REGIONAL_OFFSET(0x1a88, 0x1bc0)) = 1;
        }
        S32(REGIONAL_OFFSET(0x22ac, 0x247c)) |= 2;
        U8(REGIONAL_OFFSET(0x22aa, 0x247a)) = 0;
        if (U8(REGIONAL_OFFSET(0x22b5, 0x2485)) == 0) {
            func_ov002_0215a938(menuBytes);
        }
        LoadPartyMemberColors_020dc7e8(1, -1);
        LoadPartyMemberColors_020dc7e8(8, -1);
    }
}
