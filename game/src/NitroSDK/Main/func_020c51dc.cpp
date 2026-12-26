#include "Graphics/Draw.h"
#include <globaldefs.h>


extern "C" void StartGeometry(void);
extern "C" void Clear3DEngineTables_020c55b0(void);

// USA: func_020c51dc
extern "C" ARM void func_020c51dc(void) {
    Draw::end();

    *(volatile unsigned short*)0x4000060 = 0;
    *(volatile unsigned int*)0x4000010 = 0;

    *(volatile unsigned short*)0x4000060 |= 0x2000;
    *(volatile unsigned short*)0x4000060 |= 0x1000;
    *(volatile unsigned short*)0x4000060 &= 0xffffcffd;
    *(volatile unsigned short*)0x4000060 = (*(volatile unsigned short*)0x4000060 & ~0x3000) | 0x10;
    *(volatile unsigned short*)0x4000060 &= 0xcffb;

    StartGeometry();

    *(volatile unsigned int*)0x4000350 = 0;
    *(volatile unsigned short*)0x4000354 = 0x7fff;
    *(volatile unsigned short*)0x4000356 = 0;
    *(volatile unsigned int*)0x4000358 = 0;
    *(volatile unsigned short*)0x400035c = 0;
    *(volatile unsigned short*)0x4000008 &= ~0x3;

    Clear3DEngineTables_020c55b0();

    Draw::polygon(0x1f0080);
    Draw::texture(0);
    Draw::palette(0);
}
