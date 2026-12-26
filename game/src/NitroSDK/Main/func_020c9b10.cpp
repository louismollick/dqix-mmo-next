#include <globaldefs.h>
#include "NitroSDK/Input.h"

struct Struct_020c9b10
{
    char unknown_0_[0x3c];
    unsigned long unknown_3c_;
    char unknown_40_[0x80 - 0x40];
    unsigned char unknown_80_[0x74];
    unsigned char macAddress_f4_[6];
    char unknown_fa_[0x1e8 - 0xfa];
    unsigned char dateTime_1e8_[8];
    char unknown_1f0_[0x390 - 0x1f0];
    unsigned long unknown_390_;
    unsigned short unknown_394_;
    char unknown_396_[2];
    unsigned short unknown_398_;
};

#define SYSTEM_WORK ((const Struct_020c9b10*)0x027ffc00)
extern "C" unsigned int GeometrySeedBits();
#define VCOUNT (*(volatile unsigned short*)0x04000006)

extern volatile unsigned long long data_02111640;

unsigned short GetMain16BitTimerCounter();

static inline long inline_020c94e4()
{
    return VCOUNT;
}

// USA: GatherRandomSeed_020c9b10
extern "C" ARM void GatherRandomSeed_020c9b10(unsigned long* seed)
{
    const Struct_020c9b10* systemInfo = SYSTEM_WORK;
    const unsigned char* macAddress = systemInfo->macAddress_f4_;

    seed[0] = (unsigned long)((inline_020c94e4() << 16) | GetMain16BitTimerCounter());
    seed[1] = (unsigned long)(*(unsigned short*)(macAddress + 4) << 16) ^ (unsigned long)data_02111640;
    seed[2] = (unsigned long)(data_02111640 >> 32) ^ *(unsigned long*)macAddress ^ systemInfo->unknown_3c_;
    seed[2] ^= GeometrySeedBits();
    seed[3] = *(unsigned long*)&systemInfo->dateTime_1e8_[0];
    seed[4] = *(unsigned long*)&systemInfo->dateTime_1e8_[4];
    seed[5] = ((unsigned long)systemInfo->unknown_394_ << 16) ^ systemInfo->unknown_390_;
    seed[6] = TouchSeed();
    seed[7] = (systemInfo->unknown_398_ << 16) | (ComputeCurrentKeys() ^ 0x2fff);
}
