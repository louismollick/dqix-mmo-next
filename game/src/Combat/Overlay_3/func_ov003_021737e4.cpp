#include "host.h"
#include <globaldefs.h>
#include "Filesystem/BackgroundLoader.h"
#include "NitroSDK/Cache.h"
#include "NitroSDK/LoadToVRAM.h"
#include "NitroSDK/BGBases.h"
#include "NitroSDK/Memory.h"
#include "Resource/GameResources.h"
#include "Resource/PAC.h"

struct StringList_02072a68_2 {
    struct StringListEntry_02072a68* unknown_0_;
    short capacity_4_;
};
struct PacEntry_02020cb8_4;
struct PacEntry_02020aec;

struct Struct_ov003_021737e4 {
    void* unknown_0_;
    void* unknown_4_;
    void* pCharacterData_8_;
    char unknown_c_[0xa8 - 0xc];
    short unknown_a8_;
    short height_aa_;
    char unknown_ac_[0xb4 - 0xac];
    short characterAdvance_b4_;
    short lineHeight_b6_;
    char unknown_b8_[0xe0 - 0xb8];
};

struct Struct_ov003_021737e4_2 {
    unsigned char unknown_0_;
    unsigned char unknown_1_;
    short unknown_2_;
    char unknown_4_[0x40];
    char unknown_44_[0x80];
    char unknown_c4_[0xc6 - 0xc4];
    short unknown_c6_;
    short unknown_c8_;
    char unknown_ca_[0xd4 - 0xca];
    unsigned char unknown_d4_;
    char unknown_d5_[0xd8 - 0xd5];
    char unknown_d8_[0xed - 0xd8];
    unsigned char unknown_ed_;
    unsigned char unknown_ee_;
    unsigned char unknown_ef_;
    char unknown_f0_[0xf4 - 0xf0];
    int unknown_f4_;
    char unknown_f8_[0x1d8 - 0xf8];
    StringList_02072a68_2 unknown_1d8_;
};

extern "C" void UpdateSlimeBG_020a620c(void* scrollingBackground);
extern "C" void InitTextWindow_0204c684(void* textWindow);
extern "C" void* GetZone3D_02012fe4(void);
extern "C" char* FindStringInList_02072a68(StringList_02072a68_2* stringList, int stringId);
extern "C" void func_ov003_02172618(void* arg0, int arg1, char** arg2);

extern char data_ov003_02180a76[];

// USA: func_ov003_021737e4
extern "C" ARM void func_ov003_021737e4(Struct_ov003_021737e4_2* arg0) {
    GetGameResources();
    BackgroundLoader* var21 = BackgroundLoader::GetInstance();
    UpdateSlimeBG_020a620c(arg0->unknown_d8_);
    if (arg0->unknown_ef_ == 0) {
        arg0->unknown_f4_ = var21->QueueLoadFile(data_ov003_02180a76, NULL);
        arg0->unknown_ef_ = 1;
    } else if (arg0->unknown_ef_ == 1) {
        if (var21->GetTaskStatus(arg0->unknown_f4_) == 0) {
            return;
        }
        void* var22;
        void* var23;
        unsigned int var24;
        void* var25[3];
        int var26[3];
        var21->GetLoadedFileByID(arg0->unknown_f4_, &var23, &var24);
        int var27 = GetNumFilesInPAC((const void*)((PacEntry_02020cb8_4*)var23));
        for (int var28 = 0; var28 < var27; var28++) {
            var25[var28] = GetFileInPACByIndex((void*)((PacEntry_02020aec*)var23), var28, (const char**)(&var22), (unsigned int*)(&var26[var28]));
        }
        void* var29 = arg0->unknown_1_ ? var25[1] : var25[0];
        Struct_ov003_021737e4 var30;
        InitTextWindow_0204c684(&var30);
        var30.pCharacterData_8_ = (char*)var29 + 0x10;
        var30.unknown_a8_ = 0x20;
        var30.height_aa_ = 8;
        var30.characterAdvance_b4_ = 0xc;
        var30.lineHeight_b6_ = 0xc;
        GetZone3D_02012fe4();
        if (arg0->unknown_1_ != 0) {
            char* var31[2] = {0};
            var31[1] = arg0->unknown_4_;
            int var32 = 4;
            if (arg0->unknown_2_ == 1) {
                var31[0] = FindStringInList_02072a68(&arg0->unknown_1d8_, 0xc8);
                var32 = 0xf;
            } else if (arg0->unknown_2_ == 2) {
                var31[0] = FindStringInList_02072a68(&arg0->unknown_1d8_, 0xc9);
                var32 = 0xf;
            }
            func_ov003_02172618(&var30, var32, var31);
        } else {
            char* var33[2] = {arg0->unknown_44_, arg0->unknown_4_};
            func_ov003_02172618(&var30, 0xf, var33);
        }
        int var34 = (arg0->unknown_d4_ - 1) * 0x2000 + 0x1000;
        CleanInvalidateCacheRange((const void*)((char*)var29 + 0x10), 0x2000);
        LoadToSubBG0CharacterData((char*)var29 + 0x10, var34, 0x2000);
        int var35 = 2;
        if (arg0->unknown_1_) {
            var35 = 3;
        }
        unsigned short* var36 = (unsigned short*)GetSubBG0ScreenBase();
        int row = (arg0->unknown_d4_ - 1) * 0x100;
        host_tile_run(var36 + row, 0x100, (0x80 + row) | (var35 << 12), true);
        for (int var37 = 0; var37 < 0x100; var37++) {
            *(var36 + var37 + (arg0->unknown_d4_ - 1) * 0x100) =
                (unsigned short)(var37 + 0x80 + (arg0->unknown_d4_ - 1) * 0x100) | (unsigned short)(var35 << 12);
        }
        arg0->unknown_c8_ = (arg0->unknown_d4_ << 6) - 0xc0;
        var21->RemoveTask(arg0->unknown_f4_);
        arg0->unknown_f4_ = -1;
        arg0->unknown_ef_ = 2;
    } else if (arg0->unknown_ef_ == 2) {
        if (arg0->unknown_c6_ < arg0->unknown_c8_) {
            arg0->unknown_c6_ += (int)(0.4f * (arg0->unknown_c8_ - arg0->unknown_c6_)) + 1;
            *(volatile unsigned int*)0x04001010 = (arg0->unknown_c6_ << 16) & 0x1ff0000;
        }
        if (arg0->unknown_c6_ >= arg0->unknown_c8_) {
            arg0->unknown_c6_ = arg0->unknown_c8_;
            *(volatile unsigned int*)0x04001010 = (arg0->unknown_c6_ << 16) & 0x1ff0000;
            arg0->unknown_1_ = 0;
            arg0->unknown_2_ = -1;
            VectorizedMemset(arg0->unknown_4_, 0, 0x40);
            VectorizedMemset(arg0->unknown_44_, 0, 0x80);
            arg0->unknown_ed_ = 2;
            arg0->unknown_ef_ = 0;
        }
    }
}
