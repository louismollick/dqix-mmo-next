#include "host.h"
#include <globaldefs.h>
#include "NitroSDK/Graphics3D/RenderConfig.h"
#include "NitroSDK/Graphics3D/Graphics3D.h"
#include "NitroSDK/Matrix.h"
#include "NitroSDK/Timing.h"
#include "Graphics/LightingManager.h"
#include "Graphics/LightingInfo.h"
#include "Graphics/VRAMStaging.h"
#include "Memory/SafeAllocator.h"
#include "Resource/GameResources.h"
#include "Resource/Brightness.h"
#include "World/Object3D.h"
#include "World/Zone3D.h"
#include "World/Zone3DTypes.h"



struct Struct_0203f008;

struct Struct_0203e8f8 {
    unsigned char unknown_0_[0x14];
    Struct_0203f008* pSprite_14_;
    unsigned char unknown_18_[4];
    Object3D* pGameObject_1c_;
};

struct Struct_0203e8f8_4 {
    unsigned short x_0_;
    unsigned short y_2_;
    unsigned short logWidth_4_;
    unsigned short logHeight_6_;
    unsigned char unknown_8_[4];
    unsigned char* pData_c_;
};

struct Struct_0203e8f8_3 {
    unsigned char unknown_0_[4];
    unsigned short numPieces_4_;
    unsigned char unknown_6_[2];
    Struct_0203e8f8_4* pPieces_8_;
    unsigned char unknown_c_[8];
};

struct Struct_0203e8f8_5 {
    unsigned char unknown_0_[0x10];
    unsigned int* pFrameTextureIndices_10_;
};

struct Struct_0203e8f8_2 {
    unsigned char unknown_0_[0x10];
    void* spriteData_10_;
    unsigned char unknown_14_[2];
    unsigned short numTextures_16_;
    Struct_0203e8f8_3* pTextures_18_;
    unsigned int paletteColorCount_1c_;
    unsigned char unknown_20_[4];
    unsigned int paletteVRAMOffset_24_;
    unsigned int animationCount_28_;
    Struct_0203e8f8_5* pAnimations_2c_;
};

struct Struct_020e7990 {
    const char* animationName_0_;
    unsigned char bitmapX_4_;
    unsigned char bitmapY_5_;
    short windowX_6_;
    short windowY_8_;
    short offsetZ_a_;
    short offsetX_c_;
    unsigned char unknown_e_[2];
};

struct Struct_020e7980 {
    unsigned short edgeColors_0_[8];
};

extern "C" Struct_0203e8f8_2* GetNPCSpriteSlotOfSprite_0203f008(Struct_0203f008* sprite);
extern "C" void func_020c555c(const unsigned short* arg0);
extern "C" void Set3DClearColorAndDepth_020c5588(int color, int alpha, int depth, int polygonId, int isFogEnabled);
extern "C" void Swap3DBuffers_020d86d0(int keepTranslucentOrder, int useWDepth);
extern "C" void WaitForVBlank_020c9820(void);
extern "C" Vector3i GetNPCPosition_020406f8(Struct_0203e8f8* outPosition);
extern "C" Vector3i func_020407c4(Struct_0203e8f8* arg0);
extern "C" void ResetGeometryEngine_020c52e8(void);
extern "C" void ResetMatrixStacks_020c5414(void);
extern "C" void DrawPartyMember_ov017_0218eafc(GameResources* gameResources, int memberIndex);
extern "C" unsigned int FindNPCSpriteDataAnimation_02040184(void* spriteData, const char* animationName);
extern "C" Zone3D* GetZone3D_02012fe4(void);

struct Struct_021075f4;
extern "C" void ClearNPCSpriteCache_020401e4(Struct_021075f4* spriteCache);
extern "C" void InitNPCManager_0203cf58(Struct_021075f4* npcManager);

struct Struct_021075f4 {
    unsigned char unknown_0_[0x1e8];
    Struct_021075f4();
};

static float data_020efd90 = 30.0f;
static float data_020efd8c = 180.0f;
static float data_020efd94 = 180.0f;
static float data_020efda0 = 30.0f;
static float data_021075e0 = data_020efda0 + (data_020efd94 + (data_020efd8c + data_020efd90));
extern float data_021075e4;
static float data_021075d8 = data_021075e4 + data_020efd8c;
float data_021075e4;
static float data_021075f0 = data_021075d8 + data_020efd90;
static float data_021075ec = data_021075f0 + data_020efd94;
static char data_020efda4[] = "stand_up";
static char data_020efdad[] = "stand_down";
static char data_020efdb8[] = "stand_left";
Struct_021075f4 data_021075f4;
const Vector3i data_020e7968 = { 0, 0, 0 };
const Vector3i data_020e7974 = { 0, 0x1000, 0 };
const Struct_020e7980 data_020e7980 = { { 0x18c8, 0x18c8, 0x18c8, 0x18c8, 0x18c8, 0x18c8, 0x18c8, 0x18c8 } };
const Struct_020e7990 data_020e7990[] = {
    { data_020efdad, 0x00, 0x00, 0x60, 0x16, 0x40, 0x00 },
    { data_020efdb8, 0x40, 0x00, 0x20, 0x16, 0x20, 0x30 },
    { data_020efda4, 0x80, 0x00, -0x20, 0x16, -0x40, 0x00 },
};
extern const short data_020e9a50[];

static inline int inline_0203e8f8(int arg0, int arg1)
{
    return (int)((((long long)arg0) * arg1 + 0x800) >> 12);
}

// USA: RenderGameObjectToNPCSprite_0203e8f8
extern "C" ARM int RenderGameObjectToNPCSprite_0203e8f8(void* unused, Struct_0203e8f8* npc, SafeAllocator* allocator)
{
    Struct_020e7980 edgeColorTable;
    GameResources* resources;
    Struct_0203e8f8_2* slot;
    int offsetX;
    int offsetZ;
    if (allocator == 0)
    {
        return 0;
    }
    if (npc == 0)
    {
        return 0;
    }
    if (npc->pSprite_14_ == 0)
    {
        return 0;
    }
    if (npc->pGameObject_1c_ == 0)
    {
        return 0;
    }
    slot = GetNPCSpriteSlotOfSprite_0203f008(npc->pSprite_14_);
    if (slot == 0)
    {
        return 0;
    }
    resources = GetGameResources();
    GetCurrentTimestamp();
    edgeColorTable = data_020e7980;
    func_020c555c(edgeColorTable.edgeColors_0_);
    Set3DClearColorAndDepth_020c5588(0x7c00, 0, 0x7fff, 0, 0);
    Swap3DBuffers_020d86d0(0, 0);
    WaitForVBlank_020c9820();
    LockStagedTextureVRAMCopying();
    npc->pGameObject_1c_->EnableFlag(0x10);
    Vector3i position = GetNPCPosition_020406f8(npc);
    Vector3i rotation = func_020407c4(npc);
    ResetGeometryEngine_020c52e8();
    ResetMatrixStacks_020c5414();
    static const int sine = data_020e9a50[0x32];
    static const int cosine = data_020e9a50[0x33];
    Nitro3DRenderConfig::Reset();
    Nitro3DRenderConfig::SetDiffuseAmbientColors(LightingManager::GetInstance()->modelDiffuseColor_, 0, 0);
    {
        Object3D* gameObject = npc->pGameObject_1c_;
        gameObject->position_.x = 0x64000;
        gameObject->position_.y = 0;
        gameObject->position_.z = 0;
    }
    SetFlags04(resources, 0x1000);
    DrawPartyMember_ov017_0218eafc(resources, npc->pGameObject_1c_->unknown_4_);
    ClearFlags04(resources, 0x1000);
    npc->pGameObject_1c_->position_ = data_020e7968;
    npc->pGameObject_1c_->rotation_ = data_020e7968;
    Nitro3DRenderConfig::SubmitToFifo();
    Vector3i eye;
    {
        const Struct_020e7990* view = data_020e7990;
        unsigned int i;
        for (i = 0; i < 3; i++, view++)
        {
            int distance;
            int offsetZSquared;
            int offsetXSquared;
            offsetZ = view->offsetZ_a_ << 12;
            offsetX = view->offsetX_c_ << 12;
            offsetZSquared = inline_0203e8f8(offsetZ, offsetZ);
            offsetXSquared = inline_0203e8f8(offsetX, offsetX);
            distance = fix32_Sqrt(offsetXSquared + offsetZSquared);
            eye.x = inline_0203e8f8(cosine, offsetX);
            eye.y = inline_0203e8f8(sine, distance);
            eye.z = inline_0203e8f8(cosine, offsetZ);
            Mat4x4_WriteProjectionUnknown((-(view->windowY_8_ - 0x60)) * 0x78, (-(view->windowY_8_ + 0x60)) * 0x78, (view->windowX_6_ - 0x80) * 0x78, (view->windowX_6_ + 0x80) * 0x78, 0x1000, 0x64000, 0x1000, &g_nitro3DRenderConfig.projectionMatrix);
            g_nitro3DRenderConfig.flags &= ~0x50;
            g_nitro3DRenderConfig.eyeVector = eye;
            g_nitro3DRenderConfig.upVector = data_020e7974;
            g_nitro3DRenderConfig.targetVector = data_020e7968;
            Mat4x3_WriteViewMatrix(&eye, &data_020e7974, &data_020e7968, &g_nitro3DRenderConfig.viewMatrix);
            g_nitro3DRenderConfig.flags &= ~0xe8;
            Nitro3DRenderConfig::SubmitToFifo();
            DrawPartyMember_ov017_0218eafc(resources, npc->pGameObject_1c_->unknown_4_);
        }
    }
    Swap3DBuffers_020d86d0(0, 0);
    // The DS captured these poses from its display, then quantized the
    // pixels into a sprite. The server has no display. Keep the model and
    // the crop of each piece instead, using palette IDs above the real banks.
    int guest = host_guest(false);
    WaitForVBlank_020c9820();
    WaitForVBlank_020c9820();
    if (guest >= 0) {
        slot->paletteVRAMOffset_24_ = (0x1f00 + guest) << 4;
        for (const auto& view : data_020e7990) {
            unsigned index = FindNPCSpriteDataAnimation_02040184(&slot->spriteData_10_, view.animationName_0_);
            if (index >= slot->animationCount_28_) continue;
            const auto* frames = slot->pAnimations_2c_[index].pFrameTextureIndices_10_;
            if (!frames || *frames >= slot->numTextures_16_) continue;
            const auto& texture = slot->pTextures_18_[*frames];
            for (unsigned j = 0; j < texture.numPieces_4_; ++j) {
                const auto& piece = texture.pPieces_8_[j];
                piece.pData_c_[0] = view.bitmapX_4_ + piece.x_0_;
                piece.pData_c_[1] = view.bitmapY_5_ + piece.y_2_;
            }
        }
    }
    npc->pGameObject_1c_->position_ = position;
    npc->pGameObject_1c_->rotation_ = rotation;
    GetCurrentTimestamp();
    UnlockStagedTextureVRAMCopying();
    {
        LightingManager* lightingManager = LightingManager::GetInstance();
        Zone3D* zone = GetZone3D_02012fe4();
        int lightingIndex = lightingManager->timeOfDayIndex_;
        int lightingIndexOverride = lightingManager->lightingIndexOverride_;
        LightingInfo* lightingInfo = &zone->lighting_;
        int clearColor;
        if (lightingIndexOverride)
        {
            lightingIndex = lightingIndexOverride;
        }
        if (lightingInfo->maybeMode_ == 1)
        {
            clearColor = lightingInfo->basic_.backgroundColor[lightingIndex];
        }
        else
        {
            clearColor = lightingInfo->advanced_.backgroundColor[lightingIndex];
        }
        Set3DClearColorAndDepth_020c5588(clearColor, 0x10, 0x7fff, 0, 0);
    }
    return 1;
}

inline Struct_021075f4::Struct_021075f4()
{
    ClearNPCSpriteCache_020401e4(this);
    InitNPCManager_0203cf58(this);
}
