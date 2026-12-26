#include <globaldefs.h>
extern unsigned char g_fileScratchSpace[0x30000] __attribute__((aligned(4)));
#include "Memory/SafeAllocator.h"
#include "Filesystem/BackgroundLoader.h"
#include "Filesystem/GPC.h"
#include "Filesystem/FileIO.h"
#include "std_library_functions.h"
#include "Graphics/BGLayer.h"

struct Struct_020421c4 {
    int unknown_0_;
    short unknown_4_;
    short unknown_6_;
    short unknown_8_;
    char unknown_a_;
};

struct Struct_020421c4_2 {
    char* unknown_0_;
    short unknown_4_;
    char unknown_6_[4];
    unsigned char unknown_a_;
};

struct Struct_020421c4_3 {
    char unknown_0_[8];
    char* unknown_8_;
    char* unknown_c_;
};

struct Struct_020421c4_4;

struct Struct_020421c4_5 {
    char unknown_0_[0x34];
    void* unknown_34_;
    char unknown_38_[0x10];
    void* unknown_48_;
    void* unknown_4c_;
    void* pGlyphText_50_;
    char unknown_54_[8];
    void* pTextBuffer_5c_;
    void* pFirstTextBuffer_60_;
    void* pSecondTextBuffer_64_;
    char unknown_68_[0x26c];
    void* pSpriteAllocator_2d4_;
};

struct Struct_02107800 {
    void* unknown_0_;
    void* pWindowTiles_4_;
    void* pGlyphCodes_8_;
    void* pSecondTextBuffer_c_;
    void* pFontSet_10_;
    void* pMessageText_14_;
    void* pFirstTextBuffer_18_;
    struct Struct_020421c4_5* pMessageWindow_1c_;
    char unknown_20_[4];
    void* pTextBuffer_24_;
    void* pGlyphText_28_;
};

extern struct Struct_02107800 data_02107800;
extern SafeAllocator data_0210783c;
extern char data_020f000b;
extern char data_020f0023;
extern char gFontFileName_020f003f;

extern "C" void func_02042944(void*);
extern "C" void func_02094a24(struct Struct_020421c4_4*);
extern "C" void func_02094a20(void*, SafeAllocator*);
extern "C" void func_02094a10(int);
extern "C" void func_02042998(struct Struct_020421c4_3*);

// USA: CreateMessageWindow_020421c4
extern "C" ARM void CreateMessageWindow_020421c4(SafeAllocator* allocator) {
    unsigned int tileFileSize;
    struct Struct_020421c4 characterData;
    GPCReadPair gpcReader;
    unsigned int loadedSize;
    unsigned int var4;
    unsigned int headerSize;
    unsigned int tileDataSize;
    void* fileData;
    void* allocation;
    struct Struct_020421c4_5* messageWindow;
    unsigned int fontOffset;
    unsigned char* loadBuffer;
    unsigned int loadBufferSize;

    allocation = allocator->Allocate(0x400);
    data_0210783c.CreateTypeA(allocation, 0x400);
    data_02107800.pMessageWindow_1c_ = (struct Struct_020421c4_5*)allocator->Allocate(0x1e2c);
    // InitMessageBGLayers clears 4 KiB and UpdateMessageWindowGraphics
    // uploads both 0x800-byte maps. A shorter buffer aliases the next allocation.
    data_02107800.unknown_0_ = allocator->Allocate(0x1000);
    data_02107800.pMessageWindow_1c_->unknown_34_ = allocator->Allocate(0xe0);
    data_02107800.pMessageText_14_ = allocator->Allocate(0x960);
    data_02107800.pGlyphCodes_8_ = allocator->Allocate(0x280);
    data_02107800.pGlyphText_28_ = allocator->Allocate(0x280);
    data_02107800.pTextBuffer_24_ = allocator->Allocate(0x960);
    data_02107800.pFirstTextBuffer_18_ = allocator->Allocate(0x960);
    data_02107800.pSecondTextBuffer_c_ = allocator->Allocate(0x960);
    func_02042944(allocator);
    BackgroundLoader::AddLockGlobal();

    tileFileSize = 0;
    fileData = LoadFileIntoMemory(&data_020f000b, g_fileScratchSpace, &tileFileSize);
    ((BGLayer::CharacterData*)(&characterData))->Reset();
    if (fileData != 0) {
        memcpy(&characterData, fileData, 0xc);
    }
    tileDataSize = ((int)((BGLayer::CharacterData*)((struct Struct_020421c4_2*)&characterData))->GetVRAMSize());
    allocation = allocator->Allocate(tileDataSize);
    data_02107800.pWindowTiles_4_ = allocation;
    memcpy(allocation, (void*)((int)g_fileScratchSpace + 0x10), tileDataSize);

    GPCReadPair* gpcReaderPointer = &gpcReader;
    fontOffset = 0;
    loadedSize = fontOffset;
    loadBuffer = g_fileScratchSpace;
    loadBufferSize = 0x30000;
    ZeroInitGPCPointer(&gpcReaderPointer->pGPCFile);
    gpcReaderPointer->ZeroInitializeMachine();
    if (LoadAndDecompressGPCHeaderAndInnerFileInfo(&gpcReader.pGPCFile, &gpcReader.machine, &data_020f0023, loadBuffer, &loadedSize, loadBufferSize, 0, 0)) {
        headerSize = loadedSize;
        DecompressFileFromGPCByName(&gpcReader.pGPCFile, &gpcReader.machine, loadBuffer + headerSize, &loadedSize, loadBufferSize - headerSize, &gFontFileName_020f003f);
        loadBufferSize = (loadedSize + 3) & ~3;
        gpcReader.Reset();
        loadBufferSize = fontOffset + (fontOffset + (fontOffset + loadBufferSize));
        loadedSize = loadBufferSize;
        memcpy((void*)0x01ff9740, loadBuffer + headerSize, loadBufferSize);
    }

    BackgroundLoader::RemoveLockGlobal();
    data_0210783c.Reset();
    messageWindow = data_02107800.pMessageWindow_1c_;
    messageWindow->pSpriteAllocator_2d4_ = &data_0210783c;
    allocation = allocator->Allocate(0x68);
    func_02094a24((struct Struct_020421c4_4*)allocation);
    func_02094a20(allocation, allocator);
    func_02094a10((int)allocation);
    func_02042998((struct Struct_020421c4_3*)((char*)0x01ff9740 + fontOffset));
    if ((char*)0x01ff9740 + fontOffset != 0) {
        data_02107800.pFontSet_10_ = (void*)((char*)0x01ff9740 + fontOffset);
    }
    data_02107800.pMessageWindow_1c_->unknown_48_ = data_02107800.pMessageText_14_;
    data_02107800.pMessageWindow_1c_->unknown_4c_ = data_02107800.pGlyphCodes_8_;
    data_02107800.pMessageWindow_1c_->pGlyphText_50_ = data_02107800.pGlyphText_28_;
    data_02107800.pMessageWindow_1c_->pTextBuffer_5c_ = data_02107800.pTextBuffer_24_;
    data_02107800.pMessageWindow_1c_->pFirstTextBuffer_60_ = data_02107800.pFirstTextBuffer_18_;
    data_02107800.pMessageWindow_1c_->pSecondTextBuffer_64_ = data_02107800.pSecondTextBuffer_c_;
    gpcReader.Reset();
    ZeroDestroyGPCPointer(&gpcReader.pGPCFile);
}
