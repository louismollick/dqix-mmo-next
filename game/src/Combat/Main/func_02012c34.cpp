#include <globaldefs.h>
#include "Input/Input.h"
#include "NitroSDK/DMA.h"

struct AllocatorUnion;

extern "C" {
    void func_020c8368(void);
    void func_020c36ec(void);
    void func_020c36f0(void);
    void func_020ce270(void);
    void _Z20Initialize64BitTimerv(void);
    void _Z25InitializeActiveAlarmListv(void);
    void _Z23InitializeResourceMutexv(void);
    unsigned int _Z28SetSpecificInterruptsEnabledj(unsigned int arg0);
    void _Z19SetInterruptHandlerjPKv(unsigned int arg0, const void* arg1);
    void _Z24EnableSpecificInterruptsj(unsigned int arg0);
    int SetVBlankInterruptEnabled_020c3864(int isEnabled);
    void func_02012d18(AllocatorUnion* arg0);
    void _Z23InitializeROMFilesystemi(int arg0);
    void _Z23ChangeROMLoadDMAChannelj(int arg0);
    void InitSaveMemory_020758a8(void);
    void func_020bbd14(void);
    void InitInputLock_020e1114(void);
    void HandleVBlankInterrupt_02012bd8(void);
}

extern unsigned char data_02114e00;
extern AllocatorUnion gMainHeap_02114e20;
extern int data_02114e50;

// USA: InitSystem_02012c34
extern "C" ARM void InitSystem_02012c34(void) {
    func_020c8368();
    func_020c36ec();
    data_020f2270 = 0;
    func_020c36f0();
    func_020ce270();
    _Z20Initialize64BitTimerv();
    _Z25InitializeActiveAlarmListv();
    _Z23InitializeResourceMutexv();
    _Z28SetSpecificInterruptsEnabledj(0);
    _Z19SetInterruptHandlerjPKv(1, (const void*)HandleVBlankInterrupt_02012bd8);
    _Z24EnableSpecificInterruptsj(1);
    _Z24EnableSpecificInterruptsj(0xf08);
    volatile unsigned short* interruptMasterEnable = (volatile unsigned short*)0x04000208;
    *interruptMasterEnable;
    *interruptMasterEnable = 1;
    SetVBlankInterruptEnabled_020c3864(1);
    func_02012d18(&gMainHeap_02114e20);
    _Z24EnableSpecificInterruptsj(0x40000);
    _Z23InitializeROMFilesystemi(2);
    _Z23ChangeROMLoadDMAChannelj(2);
    InitSaveMemory_020758a8();
    func_020bbd14();
    g_keyManager.Initialize();
    g_touchInput.Initialize();
    InitInputLock_020e1114();
    data_02114e00 = 0;
    data_02114e50 = 0;
}
