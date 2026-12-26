// The DS's second processor, as the game sees it: requests on numbered
// channels, answered a little later. Here the answer is ready at once and
// waits until the game takes interrupts (see DeliverReplies).
#include "host.h"
#include "NitroSDK/Filesystem/CardReadManager.h"

extern "C"
{
    unsigned char gSaveMemory[0x10000];
    HostInput gInput;
}

#define ANSWERED_CHANNELS 0x7b80 // no clock, touch or wireless requests

#define SHARED(type, address) (*(volatile type*)(address))
static unsigned int* const registeredHandlers = (unsigned int*)0x027fff88; // [0] the game's, [1] the ARM7's
static IPCCommandHandler handlers[32];

void Reply(unsigned int channel, unsigned int argument)
{
    if (gHost.pendingReplies == 64) host_halt(4);
    gHost.replies[gHost.pendingReplies++] = { channel, argument, 0 };
}

void InitializeInterProcessorCommunication() { ZeroInitializeIPCCommandHandling(); }

void ZeroInitializeIPCCommandHandling()
{
    static bool isInitialized;
    if (isInitialized) return;
    isInitialized = true;
    registeredHandlers[IPCSide_Arm9] = 0;
    registeredHandlers[IPCSide_Arm7] = ANSWERED_CHANNELS;
    SetInterruptHandler(IRQ_MASK_FIFO_RECEIVE_NOT_EMPTY, (const void*)&HandleCommandReceivedFromArm7);
    EnableSpecificInterrupts(IRQ_MASK_FIFO_RECEIVE_NOT_EMPTY);
}

void SetArm9IPCCommandHandler(int channel, IPCCommandHandler handler)
{
    handlers[channel] = handler;
    if (handler != NULL) registeredHandlers[IPCSide_Arm9] |= 1u << channel;
    else registeredHandlers[IPCSide_Arm9] &= ~(1u << channel);
}

bool IsIPCCommandHandlerRegistered(int channel, IPCSide side) { return registeredHandlers[side] & (1u << channel); }

void HandleCommandReceivedFromArm7()
{
    while (gHost.pendingReplies != 0)
    {
        HostState::Reply first = gHost.replies[0];
        gHost.pendingReplies--;
        for (unsigned int i = 0; i < gHost.pendingReplies; i++) gHost.replies[i] = gHost.replies[i + 1];
        if (handlers[first.channel] != NULL) handlers[first.channel](first.channel, first.argument, first.flag);
    }
}

// ---- the clock

static unsigned int decimal(unsigned int n) { return n / 10 * 16 + n % 10; }

// Synchronous reads between frames must not wait on a simulated interrupt.
unsigned int ReadHostDate(unsigned int date[4])
{
    unsigned long long seconds = gInput.bootTime + gHost.clock / 33513982;
    unsigned int days = seconds / 86400, time = seconds % 86400;
    // The usual conversion of a day number to a date, with years that start in March.
    unsigned int z = days + 719468, era = z / 146097, dayOfEra = z % 146097;
    unsigned int yearOfEra = (dayOfEra - dayOfEra / 1460 + dayOfEra / 36524 - dayOfEra / 146096) / 365;
    unsigned int dayOfYear = dayOfEra - (365 * yearOfEra + yearOfEra / 4 - yearOfEra / 100);
    unsigned int monthFromMarch = (5 * dayOfYear + 2) / 153;
    unsigned int month = monthFromMarch < 10 ? monthFromMarch + 3 : monthFromMarch - 9;
    unsigned int year = yearOfEra + era * 400 + (month <= 2);
    date[0] = year % 100;
    date[1] = month;
    date[2] = dayOfYear - (153 * monthFromMarch + 2) / 5 + 1;
    date[3] = (days + 4) % 7;
    return time;
}

extern "C" int ComputeWeekday_020cfc00(const unsigned int date[4]);

// Pending replies run before the sample. GatherRandomSeed also reads the last
// sample in binary coded decimal, with bit 6 of the hour set in the afternoon.
static unsigned int readClock(unsigned int date[4])
{
    DeliverReplies();
    unsigned int time = ReadHostDate(date), hour = time / 3600;
    volatile unsigned char* to = &SHARED(unsigned char, 0x027ffde8);
    for (int i = 0; i < 4; ++i) to[i] = decimal(date[i]);
    to[4] = decimal(hour) | (hour >= 12 ? 0x40 : 0);
    to[5] = decimal(time / 60 % 60);
    to[6] = decimal(time % 60);
    to[7] = 0;
    return time;
}

// The original 100-cycle wait let alarms run after the result was written.
extern "C" int GetCurrentDate_020cf0fc(unsigned int date[4])
{
    readClock(date);
    // The game interprets the two-digit year as 2000..2099, even outside that range.
    date[3] = ComputeWeekday_020cfc00(date);
    PassTime(100);
    return 0;
}

extern "C" int GetCurrentTime_020cf1a8(unsigned int time[3])
{
    unsigned int date[4];
    unsigned int seconds = readClock(date);
    time[0] = seconds / 3600;
    time[1] = seconds / 60 % 60;
    time[2] = seconds % 60;
    PassTime(100);
    return 0;
}

// ---- buttons and touch

void SampleTouch();

/** A frame starts: the buttons and the pen as they are now. */
void ReadInput()
{
    // Both registers have a 0 where a button is held.
    SHARED(unsigned short, 0x04000130) = ~gInput.buttons & 0x3ff;
    SHARED(unsigned short, 0x027fffa8) = ~(gInput.buttons >> 10) << 10 & 0x2c00;
    PassSoundAlarms();
    if (!gHost.isTouchSampled) return;
    SampleTouch();
    // The random seed includes the last raw touch word, even after a fade.
    unsigned int sample = gInput.isTouched ? (gInput.touchX * 16) | (0x200 + gInput.touchY * 16) << 12 | 1 << 24 : 3 << 25;
    // Two halves: the word starts on a halfword boundary.
    SHARED(unsigned short, 0x027fffaa) = sample;
    SHARED(unsigned short, 0x027fffac) = sample >> 16;
}

// ---- the save chip

#include "NitroSDK/Memory.h"

// The host can transfer the whole request in one go. Check it before
// touching even the first page, and report errors to waiting tasks too.
extern "C" int func_020d0fc4(CardReadManager* manager, int command, int /*retries*/)
{
    manager->unknown_4 = command;
    Arm7CardReadData* shared = manager->pSharedData;
    const auto& request = shared->unknown_4_;
    const unsigned int from = request.unknown_8_, to = request.unknown_c_, length = request.unknown_10_;
    const unsigned int offset = command == 6 ? from : to;
    if ((command == 6 || command == 7 || command == 8) &&
        (offset > sizeof gSaveMemory || length > sizeof gSaveMemory - offset))
    {
        shared->unknown_0 = 2; // invalid parameter
        return false;
    }

    shared->unknown_0 = 0;
    if (command == 6)
        VectorizedInvertedMemcpy(gSaveMemory + from, (void*)to, length);
    else if (command == 7 || command == 8)
    {
        __builtin_memcpy(gSaveMemory + to, (const void*)from, length);
        // The SDK issued one write per buffer, even for an empty request.
        gHost.saveWrites += length ? 1 + (length - 1) / sizeof manager->unknown : 1;
    }
    return true;
}

// ---- requests

IPCResult SendCommandToArm7(int channel, int argument, bool /*flag*/)
{
    // Power requests are several words: bit 25 on the first, which
    // holds the command, and bit 24 on the last.
    static unsigned int powerCommand;
    unsigned int command = (argument & 0x7f00) >> 8;
    if (channel == POWER)
    {
        if (argument & 0x02000000) powerCommand = command;
        command = powerCommand;
        if (!(argument & 0x01000000)) return IPCResult_Success;
    }
    switch (channel)
    {
    case POWER:
        Reply(POWER, command << 8);
        break;
    case RESET:
        Reply(RESET, 0x1000);
        break;
    }
    return IPCResult_Success;
}
