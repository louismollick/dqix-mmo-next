#pragma once

typedef void(*DMACompletionCallback)(int userdata);

// DMA channel for general use, or -1 to use the CPU copy path.
extern int data_020f2270;

void DMAMemsetSynchronous(int channel, unsigned int dst, unsigned int value, unsigned int len);
void DMAMemcpySynchronous(int channel, unsigned int src, unsigned int dst, unsigned int len);
void DMAMemcpySynchronous16Bit(int channel, unsigned int src, unsigned int dst, unsigned int len);

void AwaitDMACompletion(int channel);
void ResetDMAChannel(int channel);
void ResetAllDMAChannels();
