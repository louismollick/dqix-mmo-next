#include "NitroSDK/DMA.h"
#include "NitroSDK/Interrupts.h"

extern "C" void func_020c9be0();
extern "C" void func_020ca3ec(unsigned int value, void* dst, unsigned int size);
extern "C" void func_020ca408(const void* src, void* dst, unsigned int size);
extern "C" void Memcpy16Bit_020ca3b8(const void* src, void* dst, unsigned int size);

static const unsigned int FIXED_SOURCE = 2 << 23;
static const unsigned int FIXED_DESTINATION = 2 << 21;
static const unsigned int WORDS = 1 << 26;
static const unsigned int COUNT_MASK = 0x1fffff;

struct DMARegisters
{
    unsigned int source, destination, control;
};

static volatile DMARegisters& channelRegisters(int channel)
{
    return ((volatile DMARegisters*)0x040000b0)[channel];
}

// All transfers finish immediately. Keep the final register values, including
// the cleared enable bit. Writes to I/O ports never copied data on the host.
static void recordTransfer(int channel, unsigned int src, unsigned int dst, unsigned int control)
{
    volatile DMARegisters& regs = channelRegisters(channel);
    regs.source = src;
    regs.destination = dst;
    regs.control = control;
}

static void checkSource(int channel, unsigned int address)
{
    // Channel zero cannot read I/O registers or the cartridge.
    if (channel == 0 && (address >> 24 == 4 || address >= 0x08000000))
        func_020c9be0();
}

void DMAMemsetSynchronous(int channel, unsigned int dst, unsigned int value, unsigned int len)
{
    if (!len) return;
    int prior = DisableIRQInterrupts();
    volatile unsigned int* fill = (volatile unsigned int*)0x040000e0 + channel;
    *fill = value;
    unsigned int count = (len >> 2) & COUNT_MASK;
    recordTransfer(channel, (unsigned int)fill, dst, FIXED_SOURCE | WORDS | count);
    if (dst >> 24 != 4) func_020ca3ec(value, (void*)dst, count * 4);
    SetIRQInterruptState(prior);
}

unsigned int RecordWordDMA(int channel, unsigned int src, unsigned int dst, unsigned int len)
{
    checkSource(channel, src);
    checkSource(channel, src + len);
    if (!len) return 0;
    unsigned int count = (len >> 2) & COUNT_MASK;
    recordTransfer(channel, src, dst, WORDS | count);
    return count * 4;
}

void DMAMemcpySynchronous(int channel, unsigned int src, unsigned int dst, unsigned int len)
{
    unsigned int bytes = RecordWordDMA(channel, src, dst, len);
    if (bytes && dst >> 24 != 4) func_020ca408((const void*)src, (void*)dst, bytes);
}

void DMAMemcpySynchronous16Bit(int channel, unsigned int src, unsigned int dst, unsigned int len)
{
    if (!len) return;
    checkSource(channel, src);
    checkSource(channel, src + len);
    unsigned int count = (len >> 1) & COUNT_MASK;
    recordTransfer(channel, src, dst, count);
    if (dst >> 24 != 4) Memcpy16Bit_020ca3b8((const void*)src, (void*)dst, count * 2);
}

// The cartridge transfer is a single word from a fixed source.
extern "C" void func_020ca8e8(unsigned int channel, unsigned int src, unsigned int dst, unsigned int len)
{
    checkSource(channel, src);
    if (!len) return;
    recordTransfer(channel, src, dst, 0x2f000001);
    if (dst >> 24 != 4) func_020ca3ec(*(unsigned int*)src, (void*)dst, 4);
}

// Restoring interrupts here can deliver a pending ARM7 reply, even for
// channels other than zero. Keep that boundary around graphics uploads.
void AwaitDMACompletion(int channel)
{
    int prior = DisableIRQInterrupts();
    if (channel == 0) recordTransfer(0, 0, 0, FIXED_SOURCE | FIXED_DESTINATION | 1);
    SetIRQInterruptState(prior);
}

void ResetDMAChannel(int channel)
{
    int prior = DisableIRQInterrupts();
    if (channel == 0) recordTransfer(0, 0, 0, FIXED_SOURCE | FIXED_DESTINATION | 1);
    else channelRegisters(channel).control &= ~0xba000000u; // enable, start timing and repeat
    SetIRQInterruptState(prior);
}

void ResetAllDMAChannels()
{
    for (int channel = 0; channel < 4; channel++) ResetDMAChannel(channel);
}
