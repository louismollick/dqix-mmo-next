#include <globaldefs.h>
#include "NitroSDK/Wireless.h"


typedef void (*Type_020d42e0)(void* arg);

struct Struct_020d5d34_2
{
    unsigned short consoleMask_0_;
    unsigned short unknown_2_;
    unsigned short unknown_4_[254];
};

struct WirelessRecordShare_020d5d34
{
    Struct_020d5d34_2 buffers_0_[4];
    unsigned short sequenceNumbers_800_[4];
    unsigned short receiveIndex_808_;
    unsigned short sendIndex_80a_;
    unsigned short readIndex_80c_;
    unsigned short consoleMask_80e_;
    unsigned short recordSize_810_;
    unsigned short consoleCount_812_;
    unsigned short packetSize_814_;
    unsigned short receiverIndex_816_;
    unsigned short isDoubleBuffered_818_;
    unsigned short readSequenceNumber_81a_;
    unsigned short state_81c_;
    unsigned short unknown_81e_[1];
};

extern "C" void func_020ca458(unsigned long arg0, void* arg1, unsigned long arg2);
extern "C" int SetWirelessReceiveCallback_020d4770(unsigned short receiverIndex, Type_020d42e0 callback, void* callbackData);
extern "C" int func_020d59bc(Type_020d42e0 arg0, void* arg1, const unsigned short* arg2,
                             unsigned short arg3, unsigned short arg4, unsigned short arg5,
                             unsigned short arg6);
extern "C" void func_020d6318(void* arg0);
extern "C" void func_020d63f0(void* arg0);
extern "C" void func_020d651c(void* arg0);
extern "C" unsigned short GetLocalConsoleIndex_020d46cc();
extern "C" unsigned short func_020d46fc();
extern "C" unsigned char CountSetBits_020d1ae4(unsigned int bits);

// USA: StartWirelessRecordShare_020d5d34
extern "C" ARM int StartWirelessRecordShare_020d5d34(WirelessRecordShare_020d5d34* recordShare, unsigned short receiverIndex, unsigned short consoleMask,
                                 unsigned short recordSize, int isDoubleBuffered)
{
    int result;
    int consoleIndex;
    unsigned short connectedMask = 1;
    result = CheckWirelessState_020d424c(2, 9, 10);
    if (result != 0)
        return result;
    if (recordShare == NULL)
        return 6;
    if (receiverIndex >= 16)
        return 6;
    if (consoleMask == 0)
        return 6;
    consoleIndex = GetLocalConsoleIndex_020d46cc();
    if (consoleIndex == 0)
        connectedMask = func_020d46fc();
    func_020ca458(0, recordShare, sizeof(WirelessRecordShare_020d5d34));
    recordShare->receiveIndex_808_ = 0;
    recordShare->sendIndex_80a_ = 0;
    recordShare->readIndex_80c_ = 0;
    recordShare->recordSize_810_ = recordSize;
    recordShare->receiverIndex_816_ = receiverIndex;
    recordShare->consoleMask_80e_ = 0;
    recordShare->isDoubleBuffered_818_ = isDoubleBuffered ? true : false;
    consoleMask |= 1 << consoleIndex;
    recordShare->consoleMask_80e_ = consoleMask;
    {
        const unsigned char consoleCount = CountSetBits_020d1ae4(consoleMask);
        recordShare->consoleCount_812_ = consoleCount;
        recordShare->packetSize_814_ = recordSize * consoleCount;
    }
    if (recordShare->packetSize_814_ > 508)
    {
        recordShare->consoleMask_80e_ = 0;
        return 6;
    }
    recordShare->packetSize_814_ += 4;
    recordShare->state_81c_ = 1;
    if (consoleIndex == 0)
    {
        int i;
        for (i = 0; i < 4; i++)
            recordShare->buffers_0_[i].consoleMask_0_ = recordShare->consoleMask_80e_ & (connectedMask | 1);
        SetWirelessReceiveCallback_020d4770(receiverIndex, func_020d63f0, recordShare);
        for (i = 0; i < (recordShare->isDoubleBuffered_818_ == true ? 2 : 1); i++)
        {
            int sendResult;
            recordShare->receiveIndex_808_ = (recordShare->receiveIndex_808_ + 1) & 3;
            sendResult = func_020d59bc(func_020d6318, recordShare, (unsigned short*)&recordShare->buffers_0_[i], recordShare->packetSize_814_,
                                recordShare->consoleMask_80e_ & connectedMask, recordShare->receiverIndex_816_, 1);
            if (sendResult == 7)
            {
                recordShare->sequenceNumbers_800_[i] = 0xffff;
                recordShare->sendIndex_80a_ = (recordShare->sendIndex_80a_ + 1) & 3;
            }
            else if (sendResult != 0 && sendResult != 2)
            {
                recordShare->state_81c_ = 5;
                return 1;
            }
        }
    }
    else
    {
        recordShare->sendIndex_80a_ = 3;
        SetWirelessReceiveCallback_020d4770(receiverIndex, func_020d651c, recordShare);
    }
    return 0;
}
