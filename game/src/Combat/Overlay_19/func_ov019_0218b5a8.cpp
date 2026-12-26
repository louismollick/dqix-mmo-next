#include "Graphics/Draw.h"
#include <globaldefs.h>
#include "NitroSDK/Graphics.h"
#include "NitroSDK/Matrix.h"
#include "GameState/GameState.h"
#include "Filesystem/BackgroundLoader.h"
#include "NitroSDK/Filesystem/NarcHandle.h"
#include "Memory/SafeAllocator.h"
#include "Resource/MessageSystem.h"
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "Combat/MapDisplay.h"
#include "Filesystem/FileIO.h"
#include "Graphics/OBJSpriteSet.h"
#include "Graphics/TextureArena.h"
#include "NitroSDK/VRAMAllocation.h"
#include "Resource/PAC.h"
#include "Resource/StringList.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"

struct SpriteAnimationList_02043368 {
    int pAnimations_0_;
    unsigned short animationCount_4_;
};
struct TextureVRAMArea_0203d028;
struct StringTable_0201099c_14;
struct Struct_0201099c_3;
struct SaveProgress_020a9ea4;
struct PacEntry_02020cb8_4;
struct PacEntry_02020aec;
struct GlobalFlags_02038598_4;
struct MessageWindow_020444e0;
struct OAMManager_0203bdb0;

extern "C" unsigned int* func_020d6c00();
extern "C" void SetLoadingIndicator_020daf9c(int isShown, int isFadeWaitSkipped, int isScreenBlanked, int isMainScreenForced);
extern "C" void WriteBrightnessRegister_020c39a0(short* reg, int brightness);
extern "C" void SetResources_0200fb84(int* gameState, int resources);
extern "C" char* GetBGVRAMManager_0203b628();
extern "C" void ResetBGVRAMManager_0203b634(char* bgVRAMManager);
extern "C" void* func_0203bd08(void);
extern "C" void ResetOAMManager_0203bd24(char* oamManager);
void LockStagedTextureVRAMCopying();
extern "C" unsigned int DisableTextureImageVRAMBanks();
extern "C" unsigned int DisableTexturePaletteVRAMBanks();
extern "C" unsigned int DisableMainBGVRAMBanks();
extern "C" unsigned int DisableSubBGVRAMBanks();
extern "C" unsigned int DisableMainObjVRAMBanks();
extern "C" unsigned int DisableSubObjVRAMBanks();
extern "C" void MapVRAMBanksToTextureImage(int banks);
extern "C" void MapVRAMBanksToTexturePalette(int banks);
extern "C" void MapVRAMBanksToMainBG(int banks);
extern "C" void SetMainDisplayAndBGMode_020c391c(int displayMode, int bgMode, int isBG03D);
extern "C" void MapVRAMBanksToMainObj(int banks);
void UpdateVRAMStagingVRAMBanks();
void UnlockStagedTextureVRAMCopying();
extern "C" void func_020c51dc();
extern "C" void ResetMatrixStacksToIdentity_020c537c();
extern "C" void Set3DClearColorAndDepth_020c5588(int color, int alpha, int depth, int polygonId, int isFogEnabled);
extern "C" void SetOrthographicProjection_020c5770(int, int, int, int, int, int, int, int, void*);
extern "C" MessageWindow_02021b84* GetMessageWindow_020421a0();
extern "C" void InitMessageWindow_02042c68(MessageWindow_02021b84* window);
extern "C" void CloseMessageWindow_02043124(MessageWindow_02021b84* window);
extern "C" void SetMessageWindowTextureArena_02042b30(void* window, void* textureArena);
extern "C" void InitMessageGlyphs_020432c4(MessageWindow_02021b84* window);
extern "C" void* AllocateRoundedSize_02012d88(AllocatorUnion* allocator, unsigned int size);
extern "C" void func_020440b8(char* arg0, void* arg1, void* arg2);
extern "C" void func_0202ad30();
extern "C" void LoadScreenBufferToMainBG1_0202adf0();
extern "C" void Swap3DBuffers_020d86d0(int keepTranslucentOrder, int useWDepth);
extern "C" void WaitForVBlank_020c9820();
extern "C" void func_020bbcb4();
void UnlockAndSetMainBrightness(GameResources* res, int target, int frames);
void UnlockAndSetSubBrightness(GameResources* res, int target, int frames);
void UpdateAndApplyBrightness(GameResources* res);
extern "C" void TurnOnMainDisplay_020c38d4();
extern "C" void __clear(void* arg0, int arg1);
unsigned long long GetCurrentTimestamp();
extern "C" void UpdateInput_02012efc();
extern "C" int GetMessageChoice_020457e0(MessageWindow_02021b84* window);
extern "C" void SetGlobalFlags_020466e4(unsigned int* globalFlags, unsigned int mask);
extern "C" void ResetSaveProgress_020a9ea4(SaveProgress_020a9ea4* progress);
extern "C" int CopySaveOverOtherCopy_020ab7a8(void* progress, int isSecondCopySource);
extern "C" void ClearGlobalFlags_020466f4(GlobalFlags_02038598_4* globalFlags, unsigned int mask);
extern "C" void PlayJingle_0209c6d8(void* manager, int jingleIndex);
extern "C" int func_ov019_0218c240(void* arg0);
extern "C" int ClearSaveHeader_020aba5c(int isSecondCopy);
extern "C" void UpdateMessageWindowSpriteLoad_02043368(MessageWindow_02021b84* window);
extern "C" void UpdateSound_020bbd9c();
extern "C" void ResetGeometryEngine_020c52e8();
extern "C" void ResetMatrixStacks_020c5414();
extern "C" void WriteAndLoadViewMatrix_020c57d4(int, int, int, int, void*);
extern "C" void DrawMessageWindow_020444e0(MessageWindow_020444e0* window);
extern "C" void func_ov019_0218c178(void* arg0);
extern "C" void CleanInvalidateOAMBuffers_0203bd88(void* arg0);
extern "C" void DrawMessageGlyphs_0204359c(void* window, int glyphCount);
extern "C" void UploadOAMBuffers_0203bdb0(OAMManager_0203bdb0* oamManager);
extern "C" void UpdateMessageWindowGraphics_020439b0(MessageWindow_02021b84* window, int arg1);
extern "C" void func_02012da4(AllocatorUnion* arg0, void* arg1);
extern "C" void SetGameMode_0200fb94(char* gameState, unsigned char mode);
extern "C" void SetTitleState_02012010(void* gameState, int state);

void* LoadFileIntoMemory(const char* path, void* buffer, unsigned int* outLength);

extern unsigned char g_fileScratchSpace[0x30000] __attribute__((aligned(4)));
extern AllocatorUnion gMainHeap_02114e20;
extern char gMusicManager_02109bf4[];
extern char gIconArchivePath_ov019_0218c2c0[];
extern char gArchiveMountName_ov019_0218c2d4[];
extern char gErrorScreenStringPath_ov019_0218c2d8[];
extern char gErrorScreenStringFileName_ov019_0218c2ed[];
extern char gPenSpritePath_ov019_0218c2fe[];
extern Vector3fix data_ov019_0218c294;
extern Vector3fix data_ov019_0218c2a0;

enum { Enum_ov019_0218b5a8_24 = 0x18, Enum_ov019_0218b5a8_728 = 0x2d8 };

struct Struct_ov019_0218b5a8 {
    char unknown_0_[0x28];
    unsigned char allowBrightnessApply_28_;
    char unknown_29_[0x2c - 0x29];
    char progress_2c_[0x34 - 0x2c];
    char stringList_34_[Enum_ov019_0218b5a8_24];
    int penFlags_4c_;
    int unknown_50_;
    char spriteSet_54_[0x90 - 0x54];
    SpriteAnimationList_02043368* pSpriteList_90_;
    Sprite_02043368_2* pMetatiles_94_;
    char unknown_98_[0xa0 - 0x98];
    short metatileCount_a0_;
    char unknown_a2_[0xa4 - 0xa2];
    unsigned char unknown_a4_;
    char unknown_a5_[0xa8 - 0xa5];
    Sprite_02043368_2 metatiles_a8_[14];
    SpriteAnimationList_02043368 spriteList_2d8_;
};

static inline void inline_ov019_0218b5a8(MessageWindow_02021b84* arg0, Struct_ov019_0218b5a8* arg1, int arg2) {
    StartMessage_0204500c(arg0, ((StringList*)((Struct_0201099c_3*)arg1->stringList_34_))->GetString(arg2), 0, 0xe3);
}

static inline void inline_ov016_0218b5c4(int arg0) {
    unsigned int var0 = DISPCNT;
    DISPCNT = (var0 & ~0x7000000) | (arg0 << 24);
}

static inline void inline_ov016_0218b5c4_2(int arg0) {
    unsigned int var0 = DISPCNT;
    DISPCNT = (var0 & ~0x38000000) | (arg0 << 27);
}

static inline void inline_ov017_021a86d0_2(int arg0) {
    unsigned int var0 = DISPCNT;
    DISPCNT = (var0 & ~0x1f00) | (arg0 << 8);
}

static inline void inline_ov019_0218b5a8_2(int arg0) {
    unsigned int var0 = DISPCNT;
    DISPCNT = (var0 & 0xffcfffef) | arg0;
}

static inline void inline_ov017_021c0850(int arg0) {
    *(volatile unsigned short*)0x4000304 = (unsigned short)((*(volatile unsigned short*)0x4000304 & ~0x8000) | (arg0 << 15));
}

static inline void inline_ov019_0218b5a8_3(int arg0) {
    BG0CNT = (unsigned short)((BG0CNT & ~3) | arg0);
}

static inline void inline_ov019_0218b5a8_4(int arg0, int arg1, int arg2, int arg3, int arg4, int arg5, int arg6, void* arg7) {
    SetOrthographicProjection_020c5770(arg0, arg1, arg2, arg3, arg4, arg5, arg6, 1, arg7);
}

static inline void inline_ov019_0218b5a8_5(int arg0) {
    Draw::store(arg0);
}

static inline void inline_ov019_0218b5a8_6(int arg0, int arg1, int arg2, int arg3) {
    Draw::viewport(arg0 | (arg1 << 8) | (arg2 << 16) | (arg3 << 24));
}

static inline void inline_ov019_0218b5a8_7() {
    DISPCNTSUB |= 0x10000;
}

static inline void inline_ov019_0218b5a8_8(int arg0) {
    Draw::mode(arg0);
}

static inline void inline_ov019_0218b5a8_9(Vector3fix* arg0, Vector3fix* arg1, Vector3fix* arg2, void* arg3) {
    WriteAndLoadViewMatrix_020c57d4((int)arg0, (int)arg1, (int)arg2, 1, arg3);
}

// USA: RunErrorScreen_ov019_0218b5a8
extern "C" ARM void RunErrorScreen_ov019_0218b5a8(Struct_ov019_0218b5a8* gameResources) {
    GameState* gameState = GameState::GetInstance();
    BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
    unsigned int* globalFlags = func_020d6c00();
    SetLoadingIndicator_020daf9c(0, 0, 1, 0);
    gameResources->penFlags_4c_ = 0;
    gameResources->unknown_50_ = 0;
    ((OBJSpriteSet*)(gameResources->spriteSet_54_))->Reset();
    for (int i = 0; i < 14; i++) {
        ((OBJSpriteSet::Metatile*)(&gameResources->metatiles_a8_[i]))->Reset();
    }
    ((OBJSpriteSet::List*)(&gameResources->spriteList_2d8_))->Reset();
    WriteBrightnessRegister_020c39a0((short*)0x400006c, -16);
    WriteBrightnessRegister_020c39a0((short*)0x400106c, -16);
    SetResources_0200fb84((int*)gameState, (int)gameResources);
    backgroundLoader->MaybeReset();
    ResetBGVRAMManager_0203b634(GetBGVRAMManager_0203b628());
    void* oamManager = func_0203bd08();
    ResetOAMManager_0203bd24((char*)oamManager);
    LockStagedTextureVRAMCopying();
    DisableTextureImageVRAMBanks();
    DisableTexturePaletteVRAMBanks();
    DisableMainBGVRAMBanks();
    DisableSubBGVRAMBanks();
    DisableMainObjVRAMBanks();
    DisableSubObjVRAMBanks();
    MapVRAMBanksToTextureImage(0xf);
    InitializeTextureImageAllocation(4, 1);
    MapVRAMBanksToTexturePalette(0x40);
    MapVRAMBanksToMainBG(0x10);
    inline_ov016_0218b5c4(0);
    inline_ov016_0218b5c4_2(0);
    BG1CNT = (BG1CNT & 0x43) | 4;
    inline_ov017_021a86d0_2(0x11);
    SetMainDisplayAndBGMode_020c391c(1, 0, 1);
    MapVRAMBanksToMainObj(0x20);
    inline_ov019_0218b5a8_2(0x10);
    inline_ov017_021c0850(0);
    UpdateVRAMStagingVRAMBanks();
    UnlockStagedTextureVRAMCopying();
    Nitro3D_FinishRender();
    func_020c51dc();
    ResetMatrixStacksToIdentity_020c537c();
    inline_ov019_0218b5a8_3(0);
    Set3DClearColorAndDepth_020c5588(0, 0x1f, 0x7fff, 0, 0);
    inline_ov019_0218b5a8_4(0, 0xc0000, 0, 0x100000, -0x400000, 0x400000, 0x400000, NULL);
    inline_ov019_0218b5a8_5(0);
    inline_ov019_0218b5a8_6(0, 0, 255, 191);
    InitializeTextureImageAllocation(4, 1);
    InitializeTexturePaletteVRAMAllocation((unsigned int)((void*)0x4000), 1);

    char textureArena[0x70];
    char iconTextureArena[0x70];
    ((TextureArena*)(textureArena))->Initialize(0x4000, 0x20);
    ((TextureArena*)(iconTextureArena))->Initialize(0x4000, 0x20);
    MessageWindow_02021b84* messageWindow = GetMessageWindow_020421a0();
    InitMessageWindow_02042c68(messageWindow);
    CloseMessageWindow_02043124(messageWindow);
    SetMessageWindowTextureArena_02042b30(messageWindow, textureArena);
    ((TextureArena*)((TextureVRAMArea_0203d028*)textureArena))->Reset();
    ((TextureArena*)(textureArena))->Restore();
    InitMessageGlyphs_020432c4(messageWindow);
    ((TextureArena*)(textureArena))->Save();

    unsigned int length;
    BackgroundLoader::AddLockGlobal();
    if (LoadFileIntoMemory(gIconArchivePath_ov019_0218c2c0, g_fileScratchSpace, &length) == NULL) {
        BackgroundLoader::RemoveLockGlobal();
        return;
    }
    void* block = AllocateRoundedSize_02012d88(&gMainHeap_02114e20, 0x19000);
    SafeAllocator allocator;
    allocator.CreateTypeA(block, 0x19000);
    NarcHandle narc;
    if (narc.Initialize(gArchiveMountName_ov019_0218c2d4, g_fileScratchSpace)) {
        ((TextureArena*)(iconTextureArena))->Restore();
        func_020440b8((char*)messageWindow, &allocator, g_fileScratchSpace);
        ((TextureArena*)(iconTextureArena))->Save();
        narc.Destroy();
    }
    func_0202ad30();
    LoadScreenBufferToMainBG1_0202adf0();
    *(int*)((char*)messageWindow + Enum_ov019_0218b5a8_728) = 0;
    void* stringFile = ExtractFileFromGP2((const char*)(gErrorScreenStringPath_ov019_0218c2d8), (const char*)(gErrorScreenStringFileName_ov019_0218c2ed), (unsigned int*)(&length));
    if (stringFile == NULL) {
        BackgroundLoader::RemoveLockGlobal();
        return;
    }
    ((StringList*)((StringTable_0201099c_14*)gameResources->stringList_34_))->Reset();
    ((StringList*)(gameResources->stringList_34_))->LoadFromMemory((SafeAllocator*)(&allocator), (const void*)(stringFile), length);
    BackgroundLoader::RemoveLockGlobal();

    int state = 0;
    unsigned char errorType = gameState->unknown_5cc8_;
    if (errorType == 0) {
        inline_ov019_0218b5a8(messageWindow, gameResources, 0);
    } else if (errorType == 1) {
        inline_ov019_0218b5a8(messageWindow, gameResources, 1);
    } else if (errorType == 2) {
        inline_ov019_0218b5a8(messageWindow, gameResources, 2);
        state = 1;
    } else if (errorType == 4) {
        inline_ov019_0218b5a8(messageWindow, gameResources, 10);
    } else {
        inline_ov019_0218b5a8(messageWindow, gameResources, 8);
        state = 8;
    }
    messageWindow->isOpen_998_ = 1;
    Swap3DBuffers_020d86d0(0, 1);
    WaitForVBlank_020c9820();
    func_020bbcb4();
    UnlockAndSetMainBrightness((GameResources*)gameResources, 0, 5);
    UnlockAndSetSubBrightness((GameResources*)gameResources, -16, 1);
    UpdateAndApplyBrightness((GameResources*)gameResources);
    TurnOnMainDisplay_020c38d4();
    inline_ov019_0218b5a8_7();

    Vector3fix targetPosition = data_ov019_0218c294;
    Vector3fix eyePosition;
    __clear(&eyePosition, sizeof(eyePosition));
    Vector3fix upDirection = data_ov019_0218c2a0;
    int isRunning = 1;
    unsigned long long previousTimestamp = GetCurrentTimestamp();

    for (;;) {
        UpdateInput_02012efc();
        switch (state) {
        case 1:
            if (messageWindow->isOpen_998_ == 0) {
                if (GetMessageChoice_020457e0(messageWindow) == 0) {
                    SetGlobalFlags_020466e4(globalFlags, 0x80);
                    inline_ov019_0218b5a8(messageWindow, gameResources, 5);
                    ResetSaveProgress_020a9ea4((SaveProgress_020a9ea4*)gameResources->progress_2c_);
                    state = 3;
                } else if (GetMessageChoice_020457e0(messageWindow) == 1) {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 3);
                    state = 2;
                }
                messageWindow->isOpen_998_ = 1;
            }
            break;
        case 2:
            if (messageWindow->isOpen_998_ == 0) {
                if (GetMessageChoice_020457e0(messageWindow) == 0) {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 4);
                    state = 9;
                } else if (GetMessageChoice_020457e0(messageWindow) == 1) {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 2);
                    state = 1;
                }
                messageWindow->isOpen_998_ = 1;
            }
            break;
        case 3:
            if (messageWindow->messageState_9a0_ == 4) {
                BackgroundLoader::AddLockGlobal();
                BackgroundLoader::FreeAllocationsGlobal();
                if (gameResources->unknown_50_ == 0) {
                    if (LoadFileIntoMemory(gPenSpritePath_ov019_0218c2fe, g_fileScratchSpace, &length) == NULL) {
                        BackgroundLoader::RemoveLockGlobal();
                        return;
                    }
                    ((OBJSpriteSet*)(gameResources->spriteSet_54_))->Reset();
                    for (int i = 0; i < 14; i++) {
                        ((OBJSpriteSet::Metatile*)(&gameResources->metatiles_a8_[i]))->Reset();
                    }
                    ((OBJSpriteSet::List*)(&gameResources->spriteList_2d8_))->Reset();
                    gameResources->unknown_a4_ = 0;
                    gameResources->pMetatiles_94_ = gameResources->metatiles_a8_;
                    gameResources->metatileCount_a0_ = 14;
                    gameResources->pSpriteList_90_ = &gameResources->spriteList_2d8_;
                    void* pac = g_fileScratchSpace;
                    int entryCount = GetNumFilesInPAC((const void*)((PacEntry_02020cb8_4*)pac));
                    for (int i = 0; i < entryCount; i++) {
                        void* entryName;
                        int entryLength;
                        void* entryData = GetFileInPACByIndex((void*)((PacEntry_02020aec*)pac), i, (const char**)(&entryName), (unsigned int*)(&entryLength));
                        ((OBJSpriteSet*)(gameResources->spriteSet_54_))->LoadFromNitroFile((void*)(entryData), entryLength, (SafeAllocator*)(&allocator));
                    }
                    gameResources->penFlags_4c_ |= 1;
                    gameResources->unknown_50_++;
                } else if (gameResources->unknown_50_ == 1) {
                    int copyResult = CopySaveOverOtherCopy_020ab7a8(gameResources->progress_2c_, 1);
                    if (copyResult == 1) {
                        inline_ov019_0218b5a8(messageWindow, gameResources, 0);
                        messageWindow->isOpen_998_ = 1;
                        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)globalFlags, 0x80);
                        gameResources->penFlags_4c_ &= ~1;
                        state = 0;
                    } else if (copyResult == 2) {
                        inline_ov019_0218b5a8(messageWindow, gameResources, 1);
                        messageWindow->isOpen_998_ = 1;
                        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)globalFlags, 0x80);
                        gameResources->penFlags_4c_ &= ~1;
                        state = 0;
                    } else if (copyResult == 3) {
                        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)globalFlags, 0x80);
                        state = 6;
                    } else if (copyResult == 5) {
                        ClearGlobalFlags_020466f4((GlobalFlags_02038598_4*)globalFlags, 0x80);
                        state = 4;
                    }
                    BackgroundLoader::RemoveLockGlobal();
                }
            }
            break;
        case 4:
            gameResources->penFlags_4c_ &= ~1;
            if (messageWindow->isOpen_998_ == 0) {
                inline_ov019_0218b5a8(messageWindow, gameResources, 7);
                messageWindow->isOpen_998_ = 1;
                PlayJingle_0209c6d8(gMusicManager_02109bf4, 0x35);
                state = 5;
            }
            break;
        case 5:
            if (messageWindow->isOpen_998_ == 0) {
                isRunning = 0;
            }
            break;
        case 6:
            gameResources->penFlags_4c_ &= ~1;
            if (messageWindow->isOpen_998_ == 0) {
                if (gameState->unknown_5cc8_ == 0) {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 0);
                    state = 0;
                } else {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 6);
                    PlayJingle_0209c6d8(gMusicManager_02109bf4, 0x3d);
                    state = 7;
                }
                messageWindow->isOpen_998_ = 1;
            }
            break;
        case 7:
            gameResources->penFlags_4c_ &= ~1;
            if (messageWindow->isOpen_998_ == 0) {
                inline_ov019_0218b5a8(messageWindow, gameResources, 4);
                state = 9;
                messageWindow->isOpen_998_ = 1;
            }
            break;
        case 9:
            if (messageWindow->isOpen_998_ == 0) {
                isRunning = 0;
            }
            break;
        case 8:
            gameResources->penFlags_4c_ &= ~1;
            if (messageWindow->messageState_9a0_ == 3 && func_ov019_0218c240(gameResources) != 0) {
                if (ClearSaveHeader_020aba5c(1) == 0) {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 1);
                    state = 0;
                } else {
                    inline_ov019_0218b5a8(messageWindow, gameResources, 9);
                    state = 9;
                }
            }
            break;
        }
        if (!isRunning) {
            break;
        }
        UpdateAndApplyBrightness((GameResources*)gameResources);
        backgroundLoader->RemoveAllLocks();
        if (!(gameResources->penFlags_4c_ & 1)) {
            UpdateMessageWindowSpriteLoad_02043368(messageWindow);
        }
        if (messageWindow->messageState_9a0_ != 3 && !(state == 3 && messageWindow->messageState_9a0_ == 4)) {
            messageWindow->func_020444d4(1);
        }
        UpdateSound_020bbd9c();
        ResetGeometryEngine_020c52e8();
        ResetMatrixStacks_020c5414();
        Nitro3DRenderConfig::Reset();
        DISP3DCNT = (DISP3DCNT & ~0x3000) | 8;
        DISP3DCNT = (DISP3DCNT & ~0x3000) | 0x10;
        inline_ov019_0218b5a8_8(0);
        inline_ov019_0218b5a8_9(&eyePosition, &upDirection, &targetPosition, NULL);
        inline_ov019_0218b5a8_4(0, 0xc0000, 0, 0x100000, -0x400000, 0x400000, 0x400000, NULL);
        inline_ov019_0218b5a8_8(2);
        DrawMessageWindow_020444e0((MessageWindow_020444e0*)messageWindow);
        func_ov019_0218c178(gameResources);
        CleanInvalidateOAMBuffers_0203bd88(oamManager);
        DrawMessageGlyphs_0204359c(messageWindow, 0x10);
        Swap3DBuffers_020d86d0(0, 1);
        gameResources->allowBrightnessApply_28_ = 1;
        WaitForVBlank_020c9820();
        UploadOAMBuffers_0203bdb0((OAMManager_0203bdb0*)oamManager);
        UpdateMessageWindowGraphics_020439b0(messageWindow, 1);
        gameState->CalculateDeltaTime((GetCurrentTimestamp() - previousTimestamp) * 64 * 1000 / 33514);
        previousTimestamp = GetCurrentTimestamp();
    }

    allocator.Destroy();
    func_02012da4(&gMainHeap_02114e20, block);
    SetGameMode_0200fb94((char*)gameState, 6);
    SetTitleState_02012010(gameState, 0);
}
