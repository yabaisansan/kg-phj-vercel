"""IP content served to the landing page.

Field names are snake_case here and camelCase on the wire, so the TypeScript
side reads `logoScale`, `artEdge` and so on.
"""

from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator
from pydantic.alias_generators import to_camel

HouseId = Literal["a", "b", "c"]


class Schema(BaseModel):
    model_config = ConfigDict(alias_generator=to_camel, populate_by_name=True, extra="forbid")


class Link(Schema):
    kicker: str
    title: str
    # No href: the box is shown greyed out as "준비 중".
    href: str | None = None

    @field_validator("href")
    @classmethod
    def https_only(cls, v: str | None) -> str | None:
        if v is not None and not v.startswith("https://"):
            raise ValueError("links must be https URLs")
        return v


class Theme(Schema):
    background: str = Field(description="Solid IP colour, also fills the strip left of the art")
    wash: str = Field(description="Colour of the left-side wash that keeps the copy readable")
    light: bool = Field(False, description="Light background: switch the copy to dark ink")


class BackdropSource(Schema):
    width: int = Field(gt=0)
    src: str


class Backdrop(Schema):
    sources: list[BackdropSource] = Field(min_length=1)
    # Horizontal anchor of the art (CSS percentage), before the 100px shift.
    anchor_x: str = "50%"
    # For art with a hard left edge: where it starts and where the characters
    # start, as shares of the image width, so the wash can cover the edge.
    art_edge: float | None = Field(None, ge=0, le=1)
    chars_at: float | None = Field(None, ge=0, le=1)


class Ip(Schema):
    house: HouseId
    name: str
    logo: str
    logo_scale: float = Field(1.0, gt=0, le=2)
    tagline: str
    description: str
    links: list[Link] = Field(min_length=1, max_length=3)
    theme: Theme
    backdrop: Backdrop
