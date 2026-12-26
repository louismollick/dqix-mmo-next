#include "host.h"
#include "Combat/MenuNodeChain.h"
#include "Combat/MapDisplay.h"
#include <globaldefs.h>
#include "Filesystem/BackgroundLoader.h"
#include "Memory/SafeAllocator.h"
#include "Graphics/BGLayer.h"
#include "NitroSDK/Cache.h"
#include "Resource/PAC.h"

struct Struct_ov003_0216759c {
    int characterData_0_; SafeAllocator* pAllocators_4_; BGLayer_02020cb8* pBGLayers_8_; TextWindow_0207f7f0_2* pTextWindows_c_; MenuLayout_0207f7f0* pMenuLayout_10_;
    char unknown1_14_[0x64-0x14];
    int loadTaskId_64_; char unknown_68_[8]; int page_70_; unsigned char loadState_74_; unsigned char loadStep_75_; signed char memberIndex_76_;
};
struct Struct_ov003_0216759c_2 { char unknown_0_[8]; unsigned int screenDataSize_8_; void* pScreenData_c_; };
extern "C" {
void* __clear(void*, int);
void DisableSubBGVRAMBanks();
void MapVRAMBanksToSubBG(int);
void InitTextWindow_0204c684(void*);
void SetTextWindowBuffers_0204c7a8(void*,SafeAllocator*,int,unsigned int);
void func_0207f914(void*,SafeAllocator*,const char*,const char*);
int UpdateMenuLayoutLoad_0207f9f4(void*);
void LoadToSubBGStandardPalette(const void*,unsigned int,unsigned int);
void _Z15CleanCacheRangePKvj(const void*,unsigned int);
void CloseMenuLayoutWindows_0207fe44(void*);
void func_ov003_02167a5c(void*,int,int);
}
extern char data_ov003_021800a4[];
extern char data_ov003_021800bb[];
extern char data_ov003_021800d5[];
extern unsigned short data_ov003_0217f4dc[];

// USA: UpdateMemberInfoPanelLoad_ov003_0216759c
extern "C" ARM int UpdateMemberInfoPanelLoad_ov003_0216759c(Struct_ov003_0216759c* memberInfoPanel) {
    if (memberInfoPanel->loadState_74_ != 0) return 1;
    int var0 = 1;
    BackgroundLoader* backgroundLoader = BackgroundLoader::GetInstance();
    if (memberInfoPanel->loadStep_75_ == 0) {
        *(volatile unsigned int*)0x4001010 = 0;
        *(volatile unsigned int*)0x4001014 = 0;
        SafeAllocator* allocator = memberInfoPanel->pAllocators_4_;
        allocator->Reset();
        memberInfoPanel->pBGLayers_8_ = (BGLayer_02020cb8*)allocator->Allocate(0x40);
        int textModes[2];
        __clear(textModes, sizeof(textModes));
        BGLayer_02020cb8* bgLayer;
        for (int i=0; i<2; i++) {
            bgLayer = memberInfoPanel->pBGLayers_8_+i;
            ((BGLayer*)(bgLayer))->Reset();
            ((BGLayer*)(bgLayer))->ConfigureTextMode(textModes[i]);
            bgLayer->isSubScreen_1c_0_=1;
            bgLayer->bgIndex_1c_4_=i;
            ((BGLayer*)(bgLayer))->SetPriority(i);
            ((BGLayer*)(bgLayer))->AllocateIndexBuffer((SafeAllocator*)(allocator));
            ((BGLayer*)(bgLayer))->SetOffset(0, 0);
        }
        ((BGLayer*)(memberInfoPanel->pBGLayers_8_+1))->AllocateSprites(1, (SafeAllocator*)(allocator));
        DisableSubBGVRAMBanks();
        MapVRAMBanksToSubBG(0x80);
        *(volatile unsigned short*)0x4001008 = (*(volatile unsigned short*)0x4001008 & 0x43) | 0xe00;
        *(volatile unsigned short*)0x400100a = (*(volatile unsigned short*)0x400100a & 0x43) | 0xf00;
        *(volatile unsigned short*)0x4001050 = 0;
        backgroundLoader->MaybeFreeAllocations();
        memberInfoPanel->loadTaskId_64_ = backgroundLoader->QueueLoadFile(data_ov003_021800a4,0);
        memberInfoPanel->loadStep_75_++;
        var0=0;
    } else if (memberInfoPanel->loadStep_75_ == 1) {
        if (backgroundLoader->GetTaskStatus(memberInfoPanel->loadTaskId_64_) != 0) {
            void* fileName; void* pacFile; unsigned int pacFileSize; int fileSize;
            backgroundLoader->GetLoadedFileByID(memberInfoPanel->loadTaskId_64_,&pacFile,&pacFileSize);
            int numFiles = GetNumFilesInPAC((const void*)(pacFile));
            SafeAllocator* allocators=memberInfoPanel->pAllocators_4_;
            BGLayer_02020cb8* bgLayer=memberInfoPanel->pBGLayers_8_;
            for (int i=0;i<numFiles;i++) {
                void* file=GetFileInPACByIndex((void*)(pacFile), i, (const char**)(&fileName), (unsigned int*)(&fileSize));
                if (file) {
                    ((BGLayer*)bgLayer)->ProcessGraphicsFile((const void*)file, (SafeAllocator*)allocators, fileSize);
                    bgLayer=memberInfoPanel->pBGLayers_8_+1;
                }
            }
            backgroundLoader->RemoveTask(memberInfoPanel->loadTaskId_64_);
            memberInfoPanel->loadTaskId_64_=-1;
            bgLayer=memberInfoPanel->pBGLayers_8_;
            ((BGLayer*)(bgLayer))->SetTileInRectangle(0, 0, 0, 0x20, 0x19, 0);
            ((BGLayer*)(bgLayer))->CleanCacheAndUploadIndexBuffer((const void*)(0));
            Struct_ov003_0216759c_2* sprite=((Struct_ov003_0216759c_2*)((BGLayer*)(memberInfoPanel->pBGLayers_8_+1))->GetSprite(0));
            if (sprite) {
                void* screenData; unsigned int screenDataSize=sprite->screenDataSize_8_; screenData=sprite->pScreenData_c_;
                CleanInvalidateCacheRange((const void*)(screenData), screenDataSize);
                LoadToSubBG1ScreenData(screenData,0,screenDataSize);
            }
            allocators=memberInfoPanel->pAllocators_4_;
            allocators[1].Reset();
            memberInfoPanel->pTextWindows_c_=(TextWindow_0207f7f0_2*)allocators[1].Allocate(0x380);
            for (var0=0;var0<4;var0++) {
                TextWindow_0207f7f0_2* textWindow=memberInfoPanel->pTextWindows_c_+var0;
                InitTextWindow_0204c684(textWindow);
                SetTextWindowBuffers_0204c7a8(textWindow,allocators+1,memberInfoPanel->characterData_0_,0x600);
                textWindow->pBGLayer_4_=memberInfoPanel->pBGLayers_8_;
            }
            memberInfoPanel->loadStep_75_++;
        }
        var0=0;
    } else if (memberInfoPanel->loadStep_75_ == 2) {
        SafeAllocator* allocators=memberInfoPanel->pAllocators_4_;
        allocators[2].Reset();
        memberInfoPanel->pMenuLayout_10_=(MenuLayout_0207f7f0*)allocators[2].Allocate(0x40);
        ResetMenuLayout_0207f84c(memberInfoPanel->pMenuLayout_10_);
        func_0207f914(memberInfoPanel->pMenuLayout_10_,allocators+2,data_ov003_021800bb,data_ov003_021800d5);
        memberInfoPanel->loadStep_75_++;
        var0=0;
    } else if (memberInfoPanel->loadStep_75_ == 3) {
        int loadStatus=UpdateMenuLayoutLoad_0207f9f4(memberInfoPanel->pMenuLayout_10_);
        if (loadStatus==0) memberInfoPanel->loadStep_75_++;
        if (loadStatus<0) memberInfoPanel->loadState_74_=2;
        var0=0;
    } else if (memberInfoPanel->loadStep_75_ == 4) {
        *(volatile unsigned short*)0x4001008 &= ~3;
        *(volatile unsigned short*)0x400100a = (*(volatile unsigned short*)0x400100a & ~3) | 1;
        *(volatile unsigned short*)0x400100c = (*(volatile unsigned short*)0x400100c & ~3) | 2;
        *(volatile unsigned short*)0x400100e = (*(volatile unsigned short*)0x400100e & ~3) | 3;
        *(volatile unsigned int*)0x4001000 = (*(volatile unsigned int*)0x4001000 & ~0x1f00) | 0x1300;
        CleanInvalidateCacheRange((const void*)(data_ov003_0217f4dc), 2);
        host_menu_ink(data_ov003_0217f4dc, 3);
        LoadToSubBGStandardPalette(data_ov003_0217f4dc,2,2);
        _Z15CleanCacheRangePKvj(data_ov003_0217f4dc,2);
        CleanInvalidateCacheRange((const void*)(data_ov003_0217f4dc), 2);
        LoadToSubBGStandardPalette(data_ov003_0217f4dc,0x22,2);
        _Z15CleanCacheRangePKvj(data_ov003_0217f4dc,2);
        SetMenuLayoutWindowArray_0207f7f0(memberInfoPanel->pMenuLayout_10_,memberInfoPanel->pTextWindows_c_,4);
        MenuLayout_0207f7f0* menuLayout=memberInfoPanel->pMenuLayout_10_;
        menuLayout->pBGLayers_2c_=memberInfoPanel->pBGLayers_8_;
        menuLayout->bgLayerCount_38_=1;
        memberInfoPanel->pMenuLayout_10_->windowBGIndex_3a_=0;
        memberInfoPanel->loadState_74_=1;
        memberInfoPanel->loadStep_75_=0;
        if (memberInfoPanel->page_70_ != 0 && memberInfoPanel->memberIndex_76_>=0) {
            CloseMenuLayoutWindows_0207fe44(memberInfoPanel->pMenuLayout_10_);
            signed char memberIndex=memberInfoPanel->memberIndex_76_;
            memberInfoPanel->memberIndex_76_=-1;
            func_ov003_02167a5c(memberInfoPanel,memberInfoPanel->page_70_,memberIndex);
        }
    }
    return var0;
}
