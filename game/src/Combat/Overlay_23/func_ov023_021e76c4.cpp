#include "host.h"
#include <globaldefs.h>
#include <Filesystem/BackgroundLoader.h>
#include <Memory/SafeAllocator.h>
#include <NitroSDK/Cache.h>
#include "Graphics/BGLayer.h"
#include "Resource/PAC.h"
#include "Resource/StringList.h"

#define REG_DISPCNT_SUB (*(volatile unsigned int*)0x04001000)
#define REG_BG0CNT_SUB (*(volatile unsigned short*)0x04001008)
#define REG_BG1CNT_SUB (*(volatile unsigned short*)0x0400100a)
#define REG_BG0OFS_SUB (*(volatile unsigned int*)0x04001010)
#define REG_BG1OFS_SUB (*(volatile unsigned int*)0x04001014)
#define REG_BLDCNT_SUB (*(volatile unsigned short*)0x04001050)

struct Struct_ov023_021e76c4_4 {
    char unknown_0_[0x1c];
    unsigned char isSubScreen_1c_0_ : 4;
    unsigned char bgIndex_1c_4_ : 4;
    unsigned char unknown_1d_;
    char unknown_1e_[2];
};

struct Struct_ov023_021e76c4_5 {
    Struct_ov023_021e76c4_5* unknown_0_;
    Struct_ov023_021e76c4_4* pBGLayer_4_;
    char unknown_8_[0xe0 - 8];
};

struct Struct_ov023_021e76c4_6 {
    char unknown_0_[0x98];
    Struct_ov023_021e76c4_4* pBGLayers_98_;
    char unknown_9c_[0xb2 - 0x9c];
    unsigned char bgLayerCount_b2_;
    char unknown_b3_[0xbc - 0xb3];
};

struct Struct_ov023_021e76c4 {
    char unknown_0_[8];
    unsigned int bufferSize_8_;
    void* pIndexBuffer_c_;
};

struct Struct_ov023_021e76c4_2 {
    char unknown1_0_[0x5c];
    void* pTextBuffer_5c_;
};

struct Struct_ov023_021e76c4_3 {
    SafeAllocator allocators_0_[3];
    int unknown_3c_;
    unsigned int unknown_40_;
    unsigned int unknown_44_;
    unsigned int unknown_48_;
    char stringList_4c_[0x18];
    char unknown_64_[0x10];
    unsigned char unknown_74_;
    unsigned char unknown_75_;
    char unknown_76_[2];
    Struct_ov023_021e76c4_6 windowManager_78_;
    Struct_ov023_021e76c4_4 bgLayers_134_[2];
    Struct_ov023_021e76c4_5 textWindows_174_[5];
    void* pCharacterData_5d4_;
    char* pText_5d8_;
    int isLoaded_5dc_;
    int loadStep_5e0_;
    int loadTaskId_5e4_;
};

struct BGLayer_0204b12c;
struct BGLayer_02020cb8_5;
struct BGLayer_0204af38;
struct PacEntry_02020cb8_4;
struct PacEntry_02020aec;
struct BGLayer_02020cb8_2;
struct BGLayer_0204af14;
struct TextWindow_0204c7a8;
struct TextWindowManager_0205cf78;
struct TextWindow_0205cf78_2;

extern "C" Struct_ov023_021e76c4_2* GetMessageWindow_020421a0();
extern "C" void SetTextWindowBuffers_0204c7a8(TextWindow_0204c7a8* window, SafeAllocator* allocator, int characterData, unsigned int screenDataSize);
extern "C" void SetTextWindowArray_0205cf78(TextWindowManager_0205cf78* windowManager, TextWindow_0205cf78_2* textWindows, unsigned char textWindowCapacity);

extern "C" {
void __clear(void* arg0, unsigned long arg1);
void DisableSubBGVRAMBanks();
void MapVRAMBanksToSubBG(int banks);
void LoadPartyMemberColors_020dc7e8(int destination, int partyMemberIndex);
}

extern const char gAdventureRecordStringPath_ov023_021fdd6e[];
extern const char gAdventureRecordStringFileName_ov023_021fdd88[];
extern const char gAdventureRecordBGPath_ov023_021fdd99[];
extern const unsigned short data_ov023_021fd760;

// USA: UpdatePlayerInfoPanelLoad_ov023_021e76c4
extern "C" ARM int UpdatePlayerInfoPanelLoad_ov023_021e76c4(Struct_ov023_021e76c4_3* panel)
{
    void* innerFiles[4];
    unsigned int innerFileSizes[4];
    void* stringFile;
    unsigned int stringFileSize;
    int sizeIndices[2];
    char innerFileName[4];
    void* pacFile;
    unsigned int pacFileSize;
    if (panel->isLoaded_5dc_ != 0)
        return 1;
    int isLoaded = 1;
    BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
    if (panel->loadStep_5e0_ == 0)
    {
        REG_BG0OFS_SUB = 0;
        REG_BG1OFS_SUB = 0;
        panel->loadTaskId_5e4_ = backgroundLoader->QueueLoadFileInGP2(gAdventureRecordStringPath_ov023_021fdd6e, gAdventureRecordStringFileName_ov023_021fdd88, NULL);
        isLoaded = 0;
        panel->loadStep_5e0_++;
    }
    else if (panel->loadStep_5e0_ == 1)
    {
        if (backgroundLoader->GetTaskStatus(panel->loadTaskId_5e4_))
        {
            backgroundLoader->GetLoadedFileByID(panel->loadTaskId_5e4_, &stringFile, &stringFileSize);
            panel->allocators_0_[2].Reset();
            ((StringList*)(panel->stringList_4c_))->LoadFromMemory((SafeAllocator*)(&panel->allocators_0_[2]), (const void*)(stringFile), stringFileSize);
            backgroundLoader->RemoveTask(panel->loadTaskId_5e4_);
            panel->loadTaskId_5e4_ = -1;
            panel->loadStep_5e0_++;
        }
        isLoaded = 0;
    }
    else if (panel->loadStep_5e0_ == 2)
    {
        panel->allocators_0_[0].Reset();
        panel->pText_5d8_ = (char*)GetMessageWindow_020421a0()->pTextBuffer_5c_;
        __clear(sizeIndices, sizeof(sizeIndices));
        Struct_ov023_021e76c4_4* bgLayer;
        int i;
        for (i = 0; i < 2; i++)
        {
            bgLayer = &panel->bgLayers_134_[i];
            ((BGLayer*)((unsigned char*)bgLayer))->ConfigureTextMode(sizeIndices[i]);
            bgLayer->isSubScreen_1c_0_ = 1;
            bgLayer->bgIndex_1c_4_ = i;
            ((BGLayer*)(bgLayer))->SetPriority(i);
            ((BGLayer*)((BGLayer_0204b12c*)bgLayer))->AllocateIndexBuffer((SafeAllocator*)(&panel->allocators_0_[1]));
            ((BGLayer*)((BGLayer_02020cb8_5*)bgLayer))->SetOffset(0, 0);
        }
        ((BGLayer*)((BGLayer_0204af38*)&panel->bgLayers_134_[1]))->AllocateSprites(1, (SafeAllocator*)(&panel->allocators_0_[1]));
        DisableSubBGVRAMBanks();
        MapVRAMBanksToSubBG(0x80);
        REG_BG0CNT_SUB = (REG_BG0CNT_SUB & 0x43) | 0xe00;
        REG_BG1CNT_SUB = (REG_BG1CNT_SUB & 0x43) | 0xf00;
        REG_BLDCNT_SUB = 0;
        backgroundLoader->MaybeFreeAllocations();
        panel->loadTaskId_5e4_ = backgroundLoader->QueueLoadFile(gAdventureRecordBGPath_ov023_021fdd99, NULL);
        isLoaded = 0;
        panel->loadStep_5e0_++;
    }
    else if (panel->loadStep_5e0_ == 3)
    {
        if (backgroundLoader->GetTaskStatus(panel->loadTaskId_5e4_))
        {
            backgroundLoader->GetLoadedFileByID(panel->loadTaskId_5e4_, &pacFile, &pacFileSize);
            int innerFileCount = GetNumFilesInPAC((const void*)((PacEntry_02020cb8_4*)pacFile));
            for (int i = 0; i < innerFileCount; i++)
                innerFiles[i] = GetFileInPACByIndex((void*)((PacEntry_02020aec*)pacFile), i, (const char**)((void**)innerFileName), (unsigned int*)((int*)&innerFileSizes[i]));
            Struct_ov023_021e76c4_4* bgLayer = &panel->bgLayers_134_[0];
            for (int i = 0; i < innerFileCount; i++)
            {
                if (innerFiles[i] != NULL)
                    ((BGLayer*)bgLayer)->ProcessGraphicsFile((const void*)innerFiles[i], (SafeAllocator*)(&panel->allocators_0_[1]), innerFileSizes[i]);
                bgLayer = &panel->bgLayers_134_[1];
            }
            backgroundLoader->RemoveTask(panel->loadTaskId_5e4_);
            panel->loadTaskId_5e4_ = -1;
            ((BGLayer*)(&panel->bgLayers_134_[0]))->SetTileInRectangle(0, 0, 0, 0x20, 0x19, 0);
            ((BGLayer*)((BGLayer_02020cb8_2*)&panel->bgLayers_134_[0]))->CleanCacheAndUploadIndexBuffer((const void*)(0));
            Struct_ov023_021e76c4* sprite = ((Struct_ov023_021e76c4*)((BGLayer*)((BGLayer_0204af14*)&panel->bgLayers_134_[1]))->GetSprite(0));
            if (sprite != NULL)
            {
                void* screenData;
                unsigned int screenDataSize;
                screenDataSize = sprite->bufferSize_8_;
                screenData = sprite->pIndexBuffer_c_;
                CleanInvalidateCacheRange((const void*)(screenData), screenDataSize);
                LoadToSubBG1ScreenData(screenData, 0, screenDataSize);
            }
            panel->pCharacterData_5d4_ = panel->allocators_0_[0].Allocate(0x4e00);
            Struct_ov023_021e76c4_5* textWindow;
            int windowIndex;
            for (windowIndex = 0; windowIndex < 4; windowIndex++)
            {
                textWindow = &panel->textWindows_174_[windowIndex];
                SetTextWindowBuffers_0204c7a8((TextWindow_0204c7a8*)textWindow, &panel->allocators_0_[1], (int)panel->pCharacterData_5d4_, 0x600);
                textWindow->pBGLayer_4_ = &panel->bgLayers_134_[0];
            }
            textWindow = &panel->textWindows_174_[4];
            SetTextWindowBuffers_0204c7a8((TextWindow_0204c7a8*)textWindow, &panel->allocators_0_[1], (int)panel->pCharacterData_5d4_, 0x40);
            textWindow->pBGLayer_4_ = &panel->bgLayers_134_[0];
            panel->windowManager_78_.pBGLayers_98_ = &panel->bgLayers_134_[0];
            panel->windowManager_78_.bgLayerCount_b2_ = 1;
            SetTextWindowArray_0205cf78((TextWindowManager_0205cf78*)&panel->windowManager_78_, (TextWindow_0205cf78_2*)panel->textWindows_174_, 5);
            panel->loadStep_5e0_++;
        }
        isLoaded = 0;
    }
    else if (panel->loadStep_5e0_ == 4)
    {
        REG_DISPCNT_SUB = (REG_DISPCNT_SUB & ~0x1f00) | 0x1300;
        panel->isLoaded_5dc_ = isLoaded;
        panel->loadStep_5e0_ = 0;
        LoadPartyMemberColors_020dc7e8(2, -1);
        CleanInvalidateCacheRange((const void*)(&data_ov023_021fd760), 2);
        host_menu_ink(&data_ov023_021fd760, 3);
        LoadToSubBGStandardPalette(&data_ov023_021fd760, 2, 2);
        CleanCacheRange(&data_ov023_021fd760, 2);
        CleanInvalidateCacheRange((const void*)(&data_ov023_021fd760), 2);
        LoadToSubBGStandardPalette(&data_ov023_021fd760, 0x22, 2);
        CleanCacheRange(&data_ov023_021fd760, 2);
    }
    return isLoaded;
}
