"""Profile text and evidence for migration 0003. Keep this edition immutable."""

TRIAL_SOURCES = (
    (
        "Jamaica trial record (PDF)",
        "https://upload.wikimedia.org/wikipedia/commons/4/46/"
        "The_Tryals_Of_Captain_John_Rackham_and_Other_Pirates.pdf#page=18",
    ),
    (
        "World History Connected",
        "https://journals.gmu.edu/whc/article/id/1899/",
    ),
)

# Dates refer to the events described or to a story's setting, not lifespans.
PROFILES = {
    "Grace O'Malley (Gráinne Mhaol)": {
        "historical_period": "Sea captain · 16th century",
        "region": "County Mayo, Ireland",
        "description": (
            "From her base on Clare Island, Gráinne O’Malley led galleys on raids "
            "off Ireland’s west coast. After the governor of Connacht arrested "
            "her son and brother, she took her case to Elizabeth I at Greenwich "
            "in September 1593."
        ),
        "sources": (
            (
                "Dictionary of Irish Biography",
                "https://www.dib.ie/biography/omalley-grainne-grace-granuaile-a6886",
            ),
        ),
    },
    "Zheng Yi Sao": {
        "historical_period": "Fleet leadership · 1807–1810",
        "region": "South China Sea",
        "description": (
            "When her husband Zheng Yi died in 1807, Zheng Yi Sao won the backing "
            "of his captains and helped lead a powerful alliance of pirate fleets. "
            "In 1810 she negotiated terms with Qing officials and surrendered "
            "alongside Zhang Bao."
        ),
        "sources": (
            ("JSTOR Daily", "https://daily.jstor.org/cheng-i-sao-female-pirate/"),
            (
                "Stephen Davies’ timeline (PDF)",
                "https://lbms03.cityu.edu.hk/event/bkcity_davies/"
                "stephen_davies_presentation.pdf#page=8",
            ),
        ),
    },
    "Anne Bonny": {
        "historical_period": "Piracy conviction · 1720",
        "region": "Caribbean",
        "description": (
            "Bonny sailed with John Rackham’s crew. Two witnesses said they saw "
            "her hand out gunpowder during an attack. On 28 November 1720 a court "
            "in Jamaica convicted her of piracy alongside Mary Read. What happened "
            "to Bonny afterwards remains uncertain."
        ),
        "sources": TRIAL_SOURCES,
    },
    "Mary Read": {
        "historical_period": "Piracy conviction · 1720",
        "region": "Caribbean",
        "description": (
            "Dorothy Thomas testified that John Rackham’s crew stopped her canoe "
            "off Jamaica. She saw Read and Anne Bonny each holding a pistol and a "
            "machete. A Jamaican court convicted both women of piracy in 1720. "
            "Read died in prison in April 1721."
        ),
        "sources": TRIAL_SOURCES,
    },
    "Jeanne de Clisson": {
        "historical_period": "Noblewoman · 1340s",
        "region": "Brittany and the English Channel",
        "description": (
            "Jeanne de Belleville opposed the French crown after it executed her "
            "husband, Olivier de Clisson, in 1343. A 1347 truce lists her as an "
            "ally of England’s Edward III. Accounts of her raids at sea are "
            "sparse. The black ships with red sails belong to legend."
        ),
        "sources": (
            (
                "Archives de Nantes (PDF, French)",
                "https://archives.nantes.fr/files/live/sites/Archives/files/pdf/"
                "D%C3%A9couvrir/Dossiers%20documentaires/Rues_f%C3%A9minin/"
                "suite/jeanneCorsaire_bio_DCM.pdf#page=5",
            ),
        ),
    },
    "Sayyida al Hurra": {
        "historical_period": "Governor · 16th century",
        "region": "Tétouan, Morocco",
        "description": (
            "As governor of Tétouan, Sayyida al-Hurra opened Moroccan ports to "
            "the Ottoman corsair Barbarossa. She backed raids on European ships "
            "and negotiated ransoms for captives. Her rivals ousted her in 1542."
        ),
        "sources": (
            (
                "Africana Annual (PDF)",
                "https://journals.ku.edu/africanaannual/article/download/19207/19514/65651",
            ),
            ("Religions", "https://www.mdpi.com/2077-1444/16/11/1362"),
        ),
    },
    "Rachel Wall": {
        "historical_period": "Piracy disputed · 1780s",
        "region": "Boston, Massachusetts",
        "description": (
            "Stories link Wall to piracy off New England. In her final statement "
            "she admitted stealing a silver watch from a ship moored in Boston "
            "while the crew slept. She denied the highway robbery for which she "
            "was hanged in 1789."
        ),
        "sources": (
            (
                "American Antiquarian Society",
                "https://pastispresent.org/2025/good-sources/in-her-own-words-"
                "the-life-and-death-of-rachel-wall-massachusetts-female-pirate/",
            ),
        ),
    },
    "Jacquotte Delahaye": {
        "historical_period": "Legend · 17th-century setting",
        "region": "Caribbean",
        "description": (
            "No known record from the time confirms that Jacquotte Delahaye "
            "existed. In the legend, a red-haired pirate escapes her enemies "
            "by faking her death and sailing under a man’s name."
        ),
        "sources": (
            (
                "Benerson Little on buccaneers",
                "https://benersonlittle.com/2017/01/01/"
                "of-buccaneer-christmas-dog-as-dinner-cigar-smoking-women/",
            ),
            (
                "BookBrowse on the legend",
                "https://www.bookbrowse.com/mag/btb/index.cfm/book_number/4837/"
                "the-ballad-of-jacquotte-delahaye",
            ),
        ),
    },
}


def sync_profiles(queens):
    """Refresh the eight named entries in place, including the old Zheng label."""
    created = updated = 0
    for name, profile in PROFILES.items():
        fields = {key: profile[key] for key in ("historical_period", "region", "description")}
        aliases = [name]
        if name == "Zheng Yi Sao":
            aliases.append("Zheng Yi Sao (Shi Xianggu)")
        matches = queens.filter(name__in=aliases)
        if matches.exists():
            # The original schema permits duplicate names. Keep every foreign key.
            updated += matches.exclude(name=name, **fields).update(name=name, **fields)
        else:
            queens.create(name=name, **fields)
            created += 1
    return created, updated
