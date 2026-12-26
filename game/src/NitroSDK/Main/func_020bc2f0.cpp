#include <globaldefs.h>
#include "host.h"
#include "NitroSDK/Memory/SignedAllocator.h"

struct Struct_020bc180_2
{
    int startVolume_0_;
    int targetVolume_4_;
    int elapsed_8_;
    int duration_c_;
};

struct Struct_020bc2f0;
struct Struct_020bc2f0_2;

struct Struct_020bc2f0_3
{
    SignedAllocatorList unknown_0_;
    SignedAllocatorList unknown_c_;
    unsigned long unknown_18_;
    unsigned long unknown_1c_;
    unsigned char unknown_20_;
    unsigned char unknown_21_;
    unsigned short unknown_22_;
};

struct Struct_0201099c_24
{
    void* unknown_0_;
    void* unknown_4_;
};

struct Struct_020bc2f0_4
{
    void* unknown_0_;
    Struct_020bc2f0_3* unknown_4_;
    void* unknown_8_;
    Struct_0201099c_24 unknown_c_;
    Struct_0201099c_24 unknown_14_;
    Struct_020bc180_2 unknown_1c_;
    unsigned char unknown_2c_;
    unsigned char unknown_2d_;
    unsigned char unknown_2e_;
    unsigned char unknown_2f_;
    unsigned long unknown_30_;
    unsigned short unknown_34_;
    unsigned short unknown_36_;
    unsigned short unknown_38_;
    unsigned short unknown_3a_;
    unsigned char unknown_3c_;
    unsigned char unknown_3d_;
    short unknown_3e_;
    unsigned char unknown_40_;
    unsigned char unknown_41_;
    unsigned short unknown_42_;
};

extern "C" void ReleaseSoundSlot_020bc79c(Struct_020bc2f0_4* slot);
extern "C" void AdvanceVolumeFade_020c0260(Struct_020bc180_2* fade);
extern "C" int GetVolumeFadeValue_020c022c(Struct_020bc180_2* fade);
extern "C" void func_020d1e70(int arg0, int arg1);
extern "C" int IsVolumeFadeFinished_020c0278(Struct_020bc2f0* fade);
extern "C" void StopSoundSlotNow_020bc6fc(Struct_020bc2f0_2* slot);
extern "C" void func_020d1e30(int arg0);

extern "C" SignedAllocatorList gActiveSoundList_0210f3d8;
extern "C" const short gVolumeToDecibelTenthsTable_020ed82c[];

static inline short inline_020bc2f0(int arg0)
{
    return gVolumeToDecibelTenthsTable_020ed82c[arg0];
}

static inline Struct_020bc2f0_4* inline_020bc2f0_2(Struct_020bc2f0_4* arg0)
{
    return (Struct_020bc2f0_4*)gActiveSoundList_0210f3d8.ElementAfter((SignedAllocatorHeader*)arg0);
}

// USA: func_020bc2f0
extern "C" ARM void func_020bc2f0()
{
    Struct_020bc2f0_4* var0;
    Struct_020bc2f0_4* var1;
    unsigned long var2;
    int var3;

    var2 = gInput.soundPlayers;

    var0 = inline_020bc2f0_2(NULL);
    if (var0 == NULL)
        return;

    do
    {
        var1 = inline_020bc2f0_2(var0);

        if (!var0->unknown_2d_)
        {
            if (SoundBatchDone(var0->unknown_30_))
                var0->unknown_2d_ = 1;
        }

        if (var0->unknown_2d_)
        {
            if ((var2 & (1 << var0->unknown_3c_)) == 0)
            {
                ReleaseSoundSlot_020bc79c(var0);
                continue;
            }
        }

        AdvanceVolumeFade_020c0260(&var0->unknown_1c_);

        var3 = inline_020bc2f0(var0->unknown_40_) + inline_020bc2f0(var0->unknown_41_)
            + inline_020bc2f0(var0->unknown_4_->unknown_20_)
            + inline_020bc2f0(GetVolumeFadeValue_020c022c(&var0->unknown_1c_) >> 8);

        if (var3 < -32768)
            var3 = -32768;
        else if (var3 > 32767)
            var3 = 32767;

        if (var3 != var0->unknown_3e_)
        {
            func_020d1e70(var0->unknown_3c_, var3);
            var0->unknown_3e_ = (short)var3;
        }

        if (var0->unknown_2c_ == 2)
        {
            if (IsVolumeFadeFinished_020c0278((Struct_020bc2f0*)&var0->unknown_1c_))
                StopSoundSlotNow_020bc6fc((Struct_020bc2f0_2*)var0);
        }

        if (var0->unknown_2f_)
        {
            func_020d1e30(var0->unknown_3c_);
            var0->unknown_2f_ = 0;
        }
    } while ((var0 = var1) != NULL);
}
