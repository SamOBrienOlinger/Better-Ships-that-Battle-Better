"""Source notes for the facsimiles shown alongside the biographies.

The gallery and captain avatars use separate game artwork. A depiction can
be historic even if there is no evidence the sitter posed for the artist.
"""
from typing import NamedTuple


class Illustration(NamedTuple):
    file: str
    label: str
    alt: str
    caption: str
    source: str
    url: str


COMMONS = "https://commons.wikimedia.org/wiki/File:"
ARCHIVE = {
    "Anne Bonny": Illustration(
        "images/archive/bonny.jpg", "Engraving · 1724",
        "Anne Bonny with a cutlass and a pistol, with ships behind her.",
        "Benjamin Cole pictured Bonny alongside Mary Read four years after their trial. "
        "Her appearance in this print is the artist’s interpretation.",
        "Cole’s print", COMMONS + "Ann_Bonny,_Cole_1724.jpg",
    ),
    "Mary Read": Illustration(
        "images/archive/read.jpg", "Engraving · 1724",
        "Mary Read holding a boarding axe with a sailing ship in the background.",
        "This detail from Benjamin Cole’s engraving appeared in A General History "
        "of the Pyrates three years after Read died.",
        "Cole’s print", COMMONS + "Mary_Read,_Cole_1724.jpg",
    ),
    "Grace O'Malley (Gráinne Mhaol)": Illustration(
        "images/archive/omalley.jpg", "Later engraving · 1790s",
        "Grace O’Malley stands at left, facing Elizabeth I beside a fireplace.",
        "Anthologia Hibernica illustrated the audience with Elizabeth I around "
        "two centuries after the women met.",
        "View the engraving", COMMONS + "The_meeting_of_Grace_O%27Malley_and_Queen_Elizabeth_I.jpg",
    ),
    "Jeanne de Clisson": Illustration(
        "images/archive/clisson.png", "Novel illustration · 1910",
        "Jeanne stands on a rock with a sword in one hand and her son at her side.",
        "René Vincent imagined Jeanne and her son for Pierre Maël’s historical novel "
        "La Lionne de Clisson, over five centuries after her lifetime.",
        "Bibliothèque nationale de France", "https://gallica.bnf.fr/ark:/12148/bpt6k9656307f/f6.item",
    ),
    "Zheng Yi Sao": Illustration(
        "images/archive/zheng.jpg", "Qing scroll · c. 1810",
        "A figure dressed in red aboard a vessel, surrounded by sailors.",
        "The Hong Kong Maritime Museum identifies Zheng Yi Sao in this detail "
        "from Pacifying the South China Sea. Her exact appearance remains uncertain.",
        "Hong Kong Maritime Museum", "https://www.hkmaritimemuseum.org/post/pacifying-the-south-china-sea",
    ),
    "Rachel Wall": Illustration(
        "images/archive/wall.jpg", "Boston broadside · 1789",
        "A printed statement attributed to Rachel Wall, with a small woodcut of the gallows above it.",
        "A Boston printer published Wall’s final statement with a woodcut of the "
        "execution. No portrait of her could be verified.",
        "American Antiquarian Society",
        "https://pastispresent.org/2025/good-sources/in-her-own-words-the-life-and-death-of-rachel-wall-massachusetts-female-pirate/",
    ),
    "Sayyida al Hurra": Illustration(
        "images/archive/tetouan.jpg", "Tétouan · 16th-century fresco",
        "A walled city above a river with ships at its mouth.",
        "No lifetime portrait could be verified. This fresco shows the blockade "
        "of Tétouan in 1565, decades after her rule ended.",
        "Archivo General de Ceuta (PDF)",
        "https://www.iaph.es/export/sites/default/sites/proyectorimar/documentos/JLBarcelo_Memorias_Compartidas.pdf#page=3",
    ),
    "Jacquotte Delahaye": Illustration(
        "images/archive/tortuga.jpg", "Map of Tortuga · 1667",
        "François Blondel’s chart of Tortuga with a harbour plan and fortifications.",
        "François Blondel mapped the island where later storytellers set "
        "Delahaye’s adventures. Her story survives as a legend.",
        "Bibliothèque nationale de France",
        COMMONS + "L%27Isle_de_La_Tortue_-_F._Blondel_-_btv1b53103354h.jpg",
    ),
}
