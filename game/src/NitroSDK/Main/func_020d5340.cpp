#include <globaldefs.h>
#include "NitroSDK/Wireless.h"
#include "NitroSDK/Memory.h"

extern "C" void SetWirelessCommandCallback_020d404c(int command, int callback);
extern "C" int SendWirelessRequest_020d4168(void* request, unsigned int requestSize);

struct WirelessSearchSettings_02101680 {
    int unknown_0_;
    unsigned short unknown_4_;
    unsigned short unknown_6_;
    unsigned short unknown_8_;
    unsigned char unknown_a_[6];
    unsigned short unknown_10_;
    unsigned short unknown_12_;
    unsigned char unknown_14_[0x20];
    unsigned short unknown_34_;
};

struct WirelessSearchRequest_020d5340 {
    unsigned short command_0_;
    unsigned short channelMask_2_;
    int pResultBuffer_4_;
    unsigned short resultBufferSize_8_;
    unsigned short unknown_a_;
    unsigned char unknown_c_[6];
    unsigned short unknown_12_;
    unsigned short unknown_14_;
    unsigned char unknown_16_[0x20];
    unsigned short unknown_36_;
    unsigned char unknown_38_[4];
};


// USA: StartWirelessSearch_020d5340
extern "C" ARM int StartWirelessSearch_020d5340(int callback, struct WirelessSearchSettings_02101680* searchSettings) {
    int result = CheckWirelessState_020d424c(3, 2, 3, 5);
    if (result != 0) {
        return result;
    }
    if (searchSettings == NULL) {
        return 6;
    }
    if (searchSettings->unknown_0_ == 0) {
        return 6;
    }
    if (searchSettings->unknown_4_ > 0x400) {
        return 6;
    }
    if (searchSettings->unknown_12_ > 0x20) {
        return 6;
    }
    if (searchSettings->unknown_10_ != 0 && searchSettings->unknown_10_ != 1 && searchSettings->unknown_10_ != 2 && searchSettings->unknown_10_ != 3) {
        return 6;
    }
    if ((unsigned short)(searchSettings->unknown_10_ + 0xfffe) <= 1) {
        if (searchSettings->unknown_34_ > 0x20) {
            return 6;
        }
    }
    SetWirelessCommandCallback_020d404c(0x26, callback);
    struct WirelessSearchRequest_020d5340 request;
    request.command_0_ = 0x26;
    request.channelMask_2_ = searchSettings->unknown_6_;
    request.pResultBuffer_4_ = searchSettings->unknown_0_;
    request.resultBufferSize_8_ = searchSettings->unknown_4_;
    request.unknown_a_ = searchSettings->unknown_8_;
    VectorizedInvertedMemcpy(searchSettings->unknown_a_, request.unknown_c_, 6);
    request.unknown_12_ = searchSettings->unknown_10_;
    request.unknown_36_ = searchSettings->unknown_34_;
    request.unknown_14_ = searchSettings->unknown_12_;
    VectorizedInvertedMemcpy(searchSettings->unknown_14_, request.unknown_16_, 0x20);
    result = SendWirelessRequest_020d4168(&request, 0x3c);
    return (result == 0) ? 2 : result;
}
