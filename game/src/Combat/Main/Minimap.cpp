#include <globaldefs.h>
#include "Combat/ActionDisplay.h"
#include "Combat/MapDisplay.h"
#include "GameState/GameState.h"
#include "Graphics/OBJSpriteSet.h"
#include "NitroSDK/ColorEffects.h"
#include "World/Zone3D.h"
#include "World/Zone3DTypes.h"

using Minimap = Struct_02020554;
using Marker = Struct_020236dc;
struct Struct_02024518 {
    int unknown_0_, imageIndex, x, y;
};
struct BGImage_02020fc4_3;
struct Struct_0202441c;
static_assert(sizeof(Struct_020210f8) == 0x24);
static_assert(sizeof(Sprite_02043368_2) == 40);

extern short data_020e7074[][2];
extern short data_020e7076[][2];
extern signed char data_020e7056[][2];
extern signed char data_020e7057[][2];

extern "C" void *GetBGVRAMManager_0203b628();
extern "C" Zone3D *GetZone3D_02012fe4();
extern "C" int func_0201b5b0(int arg0);
extern "C" void func_02027974(void *arg0, const unsigned char* arg1, int arg2);
extern "C" void func_0203b8bc(void *arg0, int arg1, int arg2, int arg3, int arg4, int arg5, int arg6, int arg7,
                              unsigned short arg8);
extern "C" void FillBGScreenBuffer_0203b718(void *bgVRAMManager, int screen, int bg, int fillByte);
extern "C" void DrawBGImage_0203bcb8(BGImage_02020fc4_3 *image, int x, int y);
extern "C" void UpdateMinimapBlink_0202441c(Struct_0202441c *subScreenDisplay);
extern "C" int IsMarkerMemberVisible_020243b8(void *subScreenDisplay, int memberIndex);
extern "C" int func_02024d48(Struct_020236dc* arg0, int arg1);
extern "C" void DrawMetatileAt_0202756c(void *subScreenDisplay, int positionX, int positionY, int metatileIndex, unsigned char destinationObjIndex, unsigned char priority,
                              unsigned short palette, unsigned char rotScaleDataIndex, int scaleX, int scaleY);


// Background pieces are fixed until the map changes or the camera crosses a
// tile. In particular, keep the game's rounding at negative multiples of eight.
static int tile(int pixel) { return pixel / 8 - (pixel < 0); }

static void drawPieces(Minimap* map, int x, int y, int fill) {
    map->isRedrawPending_55c_ = 0;
    FillBGScreenBuffer_0203b718(GetBGVRAMManager_0203b628(), 1, 0, fill);
    for (int i = 0; i < map->pieceCount_30_; ++i) {
        const auto& piece = map->pPieces_2c_[i];
        if (piece.imageIndex < 0 || piece.imageIndex >= map->imageCount_24_) continue;
        auto& image = map->pImages_20_[piece.imageIndex];
        DrawBGImage_0203bcb8(reinterpret_cast<BGImage_02020fc4_3*>(image.unknown_8_), x + piece.x, y + piece.y);
    }
}

static int pixels(fix32_t position, fix32_t scale) {
    return (int)((float)FIX32_MULTIPLY(position, scale) / 4096.0f);
}

// Markers have their own clock. Moving, blinking and group membership can
// change even if the background stays put.
struct Markers {
    Marker list[17];
    unsigned char counts[32] = {};
    int count;

    explicit Markers(Vector3i& leader) : count(CollectMinimapMarkers_020236dc(list, counts, &leader)) {}

    enum View { Normal, VerticalScroll, Side };
    void draw(Minimap* map, int originX, int originY, int screenX, int screenY, View view = Normal) {
        UpdateMinimapBlink_0202441c(reinterpret_cast<Struct_0202441c*>(map));
        for (int i = 0; i < count; ++i) {
            auto& m = list[i];
            if (!IsMarkerMemberVisible_020243b8(map, m.memberIndex_14_)) continue;
            const bool ship = view == VerticalScroll && m.destinationObjIndex_e_ == 0x74;
            if (view != VerticalScroll && (map->flags_5a4_ & 1) && inline_02024518(m.destinationObjIndex_e_)) continue;
            if (!ship && !func_02024d48(&m, map->isBlinkPhase_9c0_)) continue;
            int x = pixels(m.position_0_.x, map->mapScale_38_) - originX;
            int y = pixels(view == Side ? m.position_0_.y : m.position_0_.z, map->mapScale_38_) - originY;
            if (m.indexInGroup_f_ >= 0) {
                int group = counts[m.zoneGroupNumber_10_] - 1;
                x += gMinimapGroupMarkerOffsets_020e70f0[group][m.indexInGroup_f_][0];
                y += data_020e70f4[group][m.indexInGroup_f_][0];
            }
            if (view == Side) y = -y;
            if (view == VerticalScroll && !ship) {
                auto* sprites = reinterpret_cast<OBJSpriteSet*>(&map->spriteSet_94_);
                auto* icon = reinterpret_cast<OBJSpriteSet::Metatile*>(&map->metatiles_e8_[m.metatileIndex_c_]);
                if (m.followLineIndex_13_) ColorEffect_ConfigureAlphaBlend(0x04001050, 0, 3, 8, 8);
                sprites->SetMetatileOBJMode(icon, m.followLineIndex_13_ ? 1 : 0);
            }
            DrawMetatileAt_0202756c(map, (x + screenX) * 4096, (y + screenY) * 4096, m.metatileIndex_c_,
                                   m.destinationObjIndex_e_, 0, m.palette_d_, 0xff, 0x1000, 0x1000);
        }
        func_02023b5c(map, originX, originY, screenX, screenY, view == Side);
        DrawMinimapBattleMarkers_02023d84(map, list, count, originX, originY, screenX, screenY, view == Side);
    }
};

// USA: DrawScrollingMinimap_02024518
// JPN: func_02023eec
extern "C" ARM void DrawScrollingMinimap_02024518(Minimap* map) {
    GameState *gameState  = GameState::GetInstance();
    GameObject *currentLeader    = gameState->GetUnknownGameObject();
    Zone3D *zone          = GetZone3D_02012fe4();
    int zoneId = zone->currentZoneID_;
    Vector3i leaderPosition = currentLeader->obj3D_.position_;
    Markers markers(leaderPosition);

    fix32_t mapScale = map->mapScale_38_;
    int centerMapX   = pixels(map->unknown_5ac_, mapScale);
    int centerMapY   = pixels(map->centerZOrY_5b0_, mapScale);
    int leaderMapX   = pixels(leaderPosition.x, mapScale);
    int leaderMapY   = pixels(leaderPosition.z, mapScale);
    if (leaderMapX - centerMapX > 30 || centerMapX - leaderMapX > 30) {
        if (leaderMapX > centerMapX) {
            map->unknown_5ac_ += fix32_Divide((leaderMapX - centerMapX - 30) << 12, mapScale);
        } else {
            map->unknown_5ac_ -= fix32_Divide((centerMapX - leaderMapX - 30) << 12, mapScale);
        }
    }
    if (leaderMapY - centerMapY > 10 || centerMapY - leaderMapY > 20) {
        if (leaderMapY > centerMapY) {
            map->centerZOrY_5b0_ += fix32_Divide((leaderMapY - centerMapY - 10) << 12, map->mapScale_38_);
        } else {
            map->centerZOrY_5b0_ -= fix32_Divide((centerMapY - leaderMapY - 20) << 12, map->mapScale_38_);
        }
    }
    centerMapX       = pixels(map->unknown_5ac_, mapScale);
    centerMapY       = pixels(map->centerZOrY_5b0_, mapScale);
    const int centerColumn = tile(centerMapX);
    const int centerRow = tile(centerMapY);
    const bool moved = centerColumn != tile(map->leaderMapX_44_) ||
                       centerRow != tile(map->centerMapY_48_);
    map->leaderMapX_44_ = centerMapX;
    map->centerMapY_48_ = centerMapY;

    if (func_0201b5b0(zoneId)) {
        if (map->floorMapScreen_6c_ == 0) return;
        if (zone->unknown_424_ == 0) {
            unsigned char *exploredCells =
                (unsigned char*)&gameState->unk_6fc0[12] + ((zoneId % 20) - 1) * 32;
            fix32_t facingDegrees = fix32_Divide(FIX32_MULTIPLY(currentLeader->obj3D_.rotation_.y, 0xb4000), 0x3243);
            if (facingDegrees > 0xb4000) facingDegrees -= 0x168000;
            facingDegrees >>= 12;
            int aheadCellColumn, aheadCellRow;
            if (-157 > facingDegrees || facingDegrees > 157) {
                aheadCellColumn = (int) ((4.0f + (float) leaderPosition.x / 4096.0f) / 8.0f);
                aheadCellRow = (int) (((float) leaderPosition.z / 4096.0f - 2.0f) / 8.0f);
            } else {
                int isAheadCellFound = 0;
                int leaderX        = leaderPosition.x;
                int leaderZ        = leaderPosition.z;
                for (int i = 0; i < 7 && !isAheadCellFound; i++) {
                    if (data_020e7074[i][0] >= facingDegrees && facingDegrees > data_020e7076[i][0]) {
                        aheadCellColumn = (int) (((float) leaderX / 4096.0f + (float) data_020e7056[i][0]) / 8.0f);
                        aheadCellRow = (int) (((float) leaderZ / 4096.0f + (float) data_020e7057[i][0]) / 8.0f);
                        isAheadCellFound = 1;
                    }
                }
            }
            if (aheadCellColumn < 8) {
                exploredCells[aheadCellRow * 2] |= 1U << aheadCellColumn;
            } else {
                exploredCells[aheadCellRow * 2 + 1] |= 1U << (aheadCellColumn - 8);
            }
            int leaderCellColumn = (int) ((4.0f + (float) leaderPosition.x / 4096.0f) / 8.0f);
            int leaderCellRow = (int) ((4.0f + (float) leaderPosition.z / 4096.0f) / 8.0f);
            if (leaderCellColumn < 8) {
                exploredCells[leaderCellRow * 2] |= 1U << leaderCellColumn;
            } else {
                exploredCells[leaderCellRow * 2 + 1] |= 1U << (leaderCellColumn - 8);
            }
            ActiveGrottoClass* grotto = &zone->grotto_;
            func_02027974(map, grotto->floorMap_.pMapAdjacencyData, (int)map->floorMapScreen_6c_);
        }
        map->isRedrawPending_55c_ = 0;
        void* bgVRAMManager = GetBGVRAMManager_0203b628();
        FillBGScreenBuffer_0203b718(bgVRAMManager, 1, 0, map->fillByte_74_);
        int floorMapColumn        = map->mapOffsetX_18_ - centerColumn;
        int floorMapRow        = map->mapOffsetY_1c_ - centerRow + 16;
        func_0203b8bc(bgVRAMManager, 1, 0, floorMapColumn + 32, floorMapRow, (int)map->floorMapScreen_6c_, 32, 32, map->floorMapFirstTile_70_);
    } else if (moved || map->isRedrawPending_55c_) {
        drawPieces(map, map->mapOffsetX_18_ - centerColumn + 32, map->mapOffsetY_1c_ - centerRow + 16, map->fillByte_74_);
    }
    markers.draw(map, centerMapX, centerMapY, 124, 92);
}

extern "C" ARM void DrawFixedMinimap_02024e78(void* display) {
    auto* map = static_cast<Minimap*>(display);
    Vector3i position = GameState::GetInstance()->GetUnknownGameObject()->obj3D_.position_;
    Markers markers(position);
    map->leaderMapX_44_ = pixels(position.x, map->mapScale_38_);
    map->centerMapY_48_ = pixels(position.z, map->mapScale_38_);
    if (map->isRedrawPending_55c_) drawPieces(map, 0, 0, 0);
    markers.draw(map, map->mapOffsetX_18_ * 8, map->mapOffsetY_1c_ * 8, -4, -4);
}

static void verticalBackground(Minimap* map, int leaderX, int centerY) {
    int row = tile(centerY);
    map->leaderMapX_44_ = leaderX;
    map->centerMapY_48_ = centerY;
    map->unknown_3c_ = tile(leaderX);
    if (map->unknown_40_ != row) map->isRedrawPending_55c_ = 1;
    map->unknown_40_ = row;
    if (map->isRedrawPending_55c_) drawPieces(map, 0, map->mapOffsetY_1c_ - row + 16, map->fillByte_74_);
}

extern "C" ARM void DrawVerticallyCenteredMinimap_020251bc(void* display) {
    auto* map = static_cast<Minimap*>(display);
    Vector3i position = GameState::GetInstance()->GetUnknownGameObject()->obj3D_.position_;
    Markers markers(position);
    verticalBackground(map, pixels(position.x, map->mapScale_38_), pixels(position.z, map->mapScale_38_));
    markers.draw(map, map->mapOffsetX_18_ * 8, map->centerMapY_48_, -4, 92);
}

extern "C" ARM void DrawVerticallyScrollingMinimap_0202555c(Minimap* map) {
    Vector3i position = GameState::GetInstance()->GetUnknownGameObject()->obj3D_.position_;
    Markers markers(position);
    const auto scale = map->mapScale_38_;
    const int previous = map->centerZOrY_5b0_;
    const int y = pixels(position.z, scale);
    const int delta = y - pixels(previous, scale);
    auto& center = map->centerZOrY_5b0_;
    if (delta > 30) center += fix32_Divide((delta - 30) * 4096, scale);
    if (delta < -55) center -= fix32_Divide((-delta - 55) * 4096, scale);
    if (FIX32_MULTIPLY(previous, center) < 0) center = 0;
    const int at = pixels(center, scale);
    if (map->mapOffsetY_1c_ - tile(at) + 14 != 0 || at % 8 != 0) {
        if (delta > 0) {
            center = fix32_Divide((y - 30) * 4096, scale);
        } else if (delta < 0) {
            center = fix32_Divide((y + 55) * 4096, scale);
        }
    }
    verticalBackground(map, pixels(position.x, scale), pixels(center, scale));
    markers.draw(map, map->mapOffsetX_18_ * 8, map->centerMapY_48_, -4, 92, Markers::VerticalScroll);
}

extern "C" ARM void DrawSideViewMinimap_02025b0c(Minimap* map) {
    Vector3i position = GameState::GetInstance()->GetUnknownGameObject()->obj3D_.position_;
    Markers markers(position);
    const auto scale = map->mapScale_38_;
    auto& center = map->centerZOrY_5b0_;
    int delta = pixels(position.y, scale) - pixels(center, scale);
    if (delta < -5) center -= fix32_Divide((-delta - 5) * 4096, scale);
    if (delta > 5) center += fix32_Divide((delta - 5) * 4096, scale);
    map->leaderMapX_44_ = pixels(position.x, scale);
    const int previousRow = tile(map->centerMapY_48_);
    map->centerMapY_48_ = pixels(center, scale);
    if (previousRow != tile(map->centerMapY_48_) || map->isRedrawPending_55c_) {
        drawPieces(map, map->mapOffsetX_18_ + 16, map->mapOffsetY_1c_ + tile(map->centerMapY_48_) + 16, map->fillByte_74_);
    }
    markers.draw(map, 0, map->centerMapY_48_, 124, 92, Markers::Side);
}
