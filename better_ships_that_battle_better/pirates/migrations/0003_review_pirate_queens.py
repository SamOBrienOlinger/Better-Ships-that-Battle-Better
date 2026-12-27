"""Correct the built-in profiles without replacing player selections."""
from django.db import migrations, models

from pirates.history_v1 import sync_profiles


def review_profiles(apps, schema_editor):
    queens = apps.get_model("pirates", "PirateQueen").objects.using(
        schema_editor.connection.alias
    )
    sync_profiles(queens)

    # Retire only the eight unverified thumbnails shipped with the old command.
    # Preserve administrator-supplied artwork.
    old_images = {
        "Grace O'Malley (Gráinne Mhaol)": "8/8c/Grace_O%27Malley_statue.jpg",
        "Zheng Yi Sao": "f/f0/Shi_Xianggu.jpg",
        "Anne Bonny": "0/0f/Anne_Bonny.jpg",
        "Mary Read": "d/d0/Mary_Read.jpg",
        "Jeanne de Clisson": "a/a6/Jeanne_de_Clisson.jpg",
        "Sayyida al Hurra": "2/2c/Sayyida_al_Hurra.jpg",
        "Rachel Wall": "1/1c/Rachel_Wall.jpg",
        "Jacquotte Delahaye": "7/7a/Jacquotte_Delahaye.jpg",
    }
    for name, path in old_images.items():
        filename = path.rsplit("/", 1)[1]
        url = f"https://upload.wikimedia.org/wikipedia/commons/thumb/{path}/256px-{filename}"
        queens.filter(name=name, image_url=url).update(image_url="")


class Migration(migrations.Migration):
    dependencies = [("pirates", "0002_alter_userprofile_preferred_difficulty")]
    operations = [
        migrations.AlterField(
            model_name="piratequeen",
            name="image_url",
            field=models.URLField(blank=True),
        ),
        # Rolling back must not delete biographies referenced by player profiles.
        migrations.RunPython(review_profiles, migrations.RunPython.noop),
    ]
