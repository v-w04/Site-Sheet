// Plantilla OFICIAL de precios de Walmart (la de tu Precio.xlsx hecho en Excel que Walmart si acepto), sin filas de datos: encabezados, estilos, hoja oculta Hidden_price-mp y listas desplegables.
// 1-dic: el archivo que sale de Google Sheets (exportar) lo rechazo ('Error status... unexpected error'); este se arma sobre el empaquetado de Excel y solo se le agregan las filas.
// Se guarda como texto base64 (un ZIP .xlsx). No editar a mano. wmXlsxDePlantilla_ (mas abajo, en este mismo archivo) la usa.
var WM_PLANTILLA_B64 =
  'UEsDBBQAAAAIAMpRgV0hjEY6ZAEAAIwFAAATAAAAW0NvbnRlbnRfVHlwZXNdLnhtbMWUy04DMQxF90j8wyhb1ElhgRDqlAWPJSAB' +
  'HxAStxM1sSPblOnfo5kCQghaVVRiEy9i33PtPCYXXU7VElgiYWOO67GpAD2FiPPGPD3ejM5MJeowuEQIjVmBmIvp4cHkcVVAqi4n' +
  'lMa0quXcWvEtZCc1FcAupxlxdio18dwW5xduDvZkPD61nlABdaS9hplOrmDmXpJW150Crp08RzTV5TqvRzXGlZKidxoJ7RLDN8iI' +
  'ZrPoIZB/yYBaS2FwQVoAzakuHFGBH0A14lyM/ZHJkGQ36HtXNUMacqSNRY66nH4h9Du/A97r7pbAHANU94711mVojO2SfSVePBMt' +
  '6s0iu45miHV2EY+284dksUM43rORT/0dfZz8kw9tIcN6/fsoBpktQNFVAtn38Q+i28itYwgPyv3j2fv9+6K9yUcgf89UxHpi2N3E' +
  'x1Ptq0eFqQBr3Nz5J9GV8ueuof8FAoQf2Hb4S6dvUEsDBBQAAAAIAMpRgV21VTAj6wAAAEwCAAALAAAAX3JlbHMvLnJlbHOt0sFK' +
  'AzEQBuC74DuEuXdnW0FEmu1FhN5E1gcYk+lu2CQTkqjbtxcPogu19OD9559vhtnu5uDVO+fiJGpYNy0ojkasi4OGl/5xdQeqVIqW' +
  'vETWcOQCu+76avvMnqqTWEaXipqDj0XDWGu6Ryxm5EClkcRxDv4gOVAtjeQBE5mJBsZN295i/t0B3aJT7a2GvLc3oPpj4ku65XBw' +
  'hh/EvAWO9cQI5LlytGxXKUviXB0XUD3lgasGK+YpSypIKTVz8ICnRZvLRX9vi4ErWaqERjKf93wlzoHW/3miZeJHM3v8kDy9ikzf' +
  'Flz8QPcJUEsDBBQAAAAIAMpRgV1BC0shDAMAAEMHAAAPAAAAeGwvd29ya2Jvb2sueG1srZRbb+MoFMffV9rvgHh3Da6dixVn1Fys' +
  'iTS7ijqd6UukiuCTGNWAF3Diqup3X+E0l07noTs7fgBjDr/z51w8+tTKCu3AWKFVhukVwQgU14VQ2wx/u8uDAUbWMVWwSivI8BNY' +
  '/Gn85x+jvTaPa60fUSsrZTNcOlenYWh5CZLZK12DamW10UYyZ6+02Ya2NsAKWwI4WYURIb1QMqHwgZCajzD0ZiM4zDRvJCh3gBio' +
  'mBNa2VLU9kiT/CM4ycxjUwdcy5o5sRaVcE8dFCPJ08VWacPWFWS4pQlqDWpND7WGEtSa6Oippck7V1Jwo63euCuu5avod/enJKT0' +
  'TQja9zH4GCkODeyEz+EZ1ftFVu/E6p1hlPxvGiVnXPSLtOREi/B4tBEVfD+ULmJ1/TeTPlMVRhWzbl4IB0WG+xhVeg9vPpimnjSi' +
  'KjIcDWnUx+H4VM5LgwrYsKZydyXIIz7DtNcbRom3lDy9qRwYxRxMtXKg3G+quY49LbXggG7hn0YYsF3p4fGopQnjKVvbJXMlakyV' +
  '4Wm6+mbB2NV0MZnfrmZG12vdru5ZJZlxq6UBLrRdXdQpey/wP1Qq4/764Unj4f3HWIxHrUmPWVo6gwzsFrMvzLqvbAcZJhgVr+27' +
  'KDJMrx8UNyl9eCbXpDekOQnym0E/iKP+JBgOpnGQJ/Ob6XCWT+d5/oJ9C6Zcs8aVr7nx6AzH/Z9s/cXa4w4laSOKs4xn8voEPxmO' +
  'z4u/sK+K7wL29lwkfonae6EKvc9wQCOC0dPb5b5b3YvClb7KSHz69hnEtnQZpknfG26Ese6rD3WGKUaMO7GDO7buVq2JvOwf5M4O' +
  'SvM8z7vhjdzwQm+XweOMVNcfn0VRgHqojeAQyBqjbrNLRfend5DhsrPByKTet1kU1JMvKUt//OJsdGEcdTKOvjmr+NIgP3VOhpRE' +
  'A28BrftiXTejxogMP9OY3PTJMA7I/DoJ4sEwCgbxdRRM41k0T/rz2XySvPzO327XVulF6/OSGXdnGH8UansLmwmz4APjLwStO4yd' +
  '6vB4avwvUEsDBBQAAAAIAMpRgV1KqaZh8gAAAEcDAAAaAAAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHO90k1LxDAQBuC74H8I' +
  'c7dp6weybLoXEfaq9QeEdtqEzUfJjNr+e6Giu4WleFg8hXkP7zyE2e5G78QHJrIxKCiyHASGJrY29Are6uebRxDEOrTaxYAKJiTY' +
  'VddX2xd0mm0MZOxAYvQukALDPGykpMag15TFAcPoXReT10xZTL0cdHPQPcoyzx9kOu2AatEp9q2CtG9vQdTTgH/pjl1nG3yKzbvH' +
  'wGdWSDboEUStU4+sYB6/wyIbvQN53lBe0vAZ04EMIh8dvxHJ+SnXMMU/Y1Z/5v6SGDI6YfvKyYaejqBFvIa5uyiGJ4eninn+WS8X' +
  '5199AVBLAwQUAAAACADKUYFdWPZ3/2QEAAA4FgAAGAAAAHhsL3dvcmtzaGVldHMvc2hlZXQxLnhtbJ2Y247iOBCG71fad4h83yRO' +
  'CA2IMBrOR2m02sO1CQayk8TISTeMRvvuq6Qb2lXEpdZwgRI+qhL/VWW7PPhyzVLnVeoiUXnEeMtjjsxjtU/yY8T++nP21GVOUYp8' +
  'L1KVy4j9kAX7Mvz9t8FF6e/FScrSuWZpXkTsVJbnvusW8Ulmomips8yvWXpQOhNl0VL66BZnLcW+NspS1/e8jpuJJGdvHvr6Mz7U' +
  '4ZDEcqLil0zm5ZsTLVNRJiovTsm5uHnL4s+4y4T+/nJ+ilV2FmWyS9Kk/FE7ZU4W95fHXGmxS2XErrwtYueqnav2nasObo+pf394' +
  'UpbEWhXqULZilb2/8+Pwe27PFfHd0+P4P+WGt10tX5MqgB+u/F/0Fd59+R/Ogl901rk7q+TS/ZdkH7Gf3vvnyfM8/nS7evu6ff5j' +
  'w8E+yWReGTtaHiL2lfe3fsjc4aB+wt+JvBTGtVPl406p79XNch8xr/qr+/DfWR38b9rZiUKOVfpPsi9PEeMec/byIF7S8uPHNm/x' +
  'ttfxwzv7Q10WMjmeyojxj3eZiFIMB1pdHB0xzpziLKqC4H0esOEgrn79yplTRqxgw8Hr0Bu4r8OBG7+zkck4ZGOT+ZBNTBZANjVZ' +
  'G7KZyULI5ibrQLYw2TNkS5N1IVuZrAfZGowdCbMBECmzBfBDGleryz0YfnMwfNMUKTcCEEk3BhBpNwEQiTcFEKk3AxDJNwcQ6bcw' +
  'oY/0WwKI9FsBiFJrDSBSaAMgUmgLYNgclqA5LIFpivQbBUSRAEOk7SQgqgQYIt1nAVEmAVEmwCmK1zIg6iQg6gSMAtcJgLhOgk/U' +
  'Sbs5IG3TL0qREYBI2DEFJxScUnBGwTkFFwCinF1SlivKck1Zbii4tUAQlrA5LKFpijJzBCBKzTGAuFAoOAUQVwoF5xRcUM9cUnBF' +
  'wTWAqJQ2FNxa3IKwdJrD0jGXXK/Z9LnZ9Nk0xbObCRGbEmxBsDXBNs0MDKPbPIyuOQw8XwCI5wsKTig4peCMgnMKLii4pOCKgmsK' +
  'bii4tUAQll5zWHqmKZrBRj0qLBScUHBKwRkF5xRcUHBJwRUF1xTcUHBrgSAsVXPR2BN4pjGeyCHFMzlJJySdknRG0jlJFyRdknRF' +
  '0jVJNyTd2igMkq1xA52UZUXglkaDm7vhdtdibNkOc3Pn1u5ZjC1bN27uL0LLasQtGwxuroIhx8kFqI/FtlD4YMsSys01NLSVk2UR' +
  '5ebCFbYtxpali5vza2jpW3xLIftmgoWWBPMtCebzT0whvq2TNRMsRNugMaAoUAsAkeUWQGt3bUlcH3ROXfxSgD70s6Cz8vBrAWrZ' +
  'nPjNJTH2zZLoPMgBKJ7mIbXklt9cTgvfLIkOzi3XOEOqL79pVcq4OtB0zqIoLkrvIzaaTmbMqXl9xqR2/8q4LN7Om2KZC52o+s4d' +
  'Ds7iKLdCH5O8cFJ5KCPmtZ6Zo98OrurrUp3rq5A5O1WWKrvdnaTYS13dBcw5KFXebqrTtPuZ7/B/UEsDBBQAAAAIAMpRgV1pmrS7' +
  'JAYAAJYUAAAYAAAAeGwvd29ya3NoZWV0cy9zaGVldDIueG1s3VhLj9s2EL4X6H9giQA5yXq/DMuB3/Y6KYJsmh4LrkSviZVElaLX' +
  '3gT574UoWZYpZmukt/rglUfffPPkrEajd6csBc+YlYTmETQHBgQ4j2lC8scI/vF5qQUQlBzlCUppjiP4gkv4bvzrL6MjZU/lHmMO' +
  'TlmalxHcc14Mdb2M9zhD5YAWOD9l6Y6yDPFyQNmjXhYMo0QoZaluGYanZ4jksGYYsls46G5HYjyn8SHDOa9JGE4RJzQv96Qoz2xZ' +
  'fAtdhtjTodBimhWIkweSEv4iSCHI4uHmMacMPaQ4gifTQTE4MXBiFjgx+2xGyHuWMhIzWtIdH8Q0a3zuhx/qoY7ilqkf/000pqMz' +
  '/EyqAl6orJ/kclsu60Jm/ySZ15JV6WLDA0ki+M1oPpphGKZWX5n1z/bzHY5HCclwXikDhncRnJjDreWHLtTHI2HjC8HHsnMNOHq4' +
  'xymOOU4iaELwldLsPkYp/r0qeBpB0zAgqPr2gdKnSmWTRNCA41GBcgxO90VKeAQdCF6ayxACTov3eMdnOE0juLD80IYAxZw844+o' +
  'Og8PlHOafSKPey4OCscR3DH6FefCUeFPFUMh0JwWNVRxr2aqjP34bmOndqD2qU4KKP8WWWpTpLd56V6f87UUR+AjAw+oxDOa/kkS' +
  'vq8SBEGCd+iQ8ovQNgaB6zpe4Lvt3U/0uMaVLxE0hbmYpqX4BhnJRfYzdIqgDcHxzALBniQJFnf1DtZpsE6LdfyOxZK/VOfPhSA+' +
  'lJxmZ1evONyGw205LHfgm0Zodyi8Vym8hsK7UBitqvm6eb/R9S/hOjd6HjSqwcWsf6Nq2KiGP+FxVWmhbJpXJWq0fdFCdVFFw8wR' +
  'R+MRo0fARHXLAlUz3xxW+pe6jkdxBZiYEPAIlnA8eh573kh/rtiam4tKvQpYbwRLWbCpBaZwWWf02Fq2ZMs8gq4xMM+xtk159mRu' +
  '1VRBxyHLkhyqMZbXddq/xiwbjNM6uWokditZ9ySbntZdI3FbybYruQrWvg72HJFdRxS2DItachEsZcGqFlhXZQmuI1w3GOvifU9y' +
  '15NsW2bZe0dRKtMd+G4biFOrGq+VpsaYXYwZSqVRYaTgVgqMZUgJUPG415hNg7G6GKlV7lS27GvMVoVxWsxVIt0fJrJ/8Oau4HU6' +
  'tFK2Fn2EdD6XfYSUhVUfYUlm1gqIlKdNDTHtLkaq212fxpbKtlVATHUmvX9tSU9wdT3y5Pz1Ib7k0VIBMaUMKiBS668VEKmLNjXE' +
  '7MbuO1IGFTRSObcKiKfOoK8eSX59ki8TyZcnkixY+TdMJL83T/3ePPV789T/0UQKVOX3BpfqB3U6X5tHwQ3zSIHxpd5fqTBy+CqM' +
  'ZGsT9OdRILXjnYInkPpxq8JY6h4If5RGwPckfprSq/+/Ya+3AqmLFwqI1MRLBUSeSQqINNjWCog8k8L+iQrkmaSgkcqy7UNCQ8qm' +
  '3nmuyjB7FI/zJYjpIRdLSEdaL0BzazgXjS/JV/Zwa6vk/nDrK+QLa7gVR1W/mK1WoEf8AbFHkpcgxTseQWPgQ8Dq5ylxzWkhrlwI' +
  '6m3k/GuPUYJZ9cuGYEcpP//Qa957zA8FoIzgnItFPYIFZZwhwiFgw2orZJtEHFh84u9LLv6CAyMR/DabLbyJ6/pa6E9nmvMQhNpk' +
  'PvW0eTgL7dlkMrXny++dbfw/7OLiZcR4dDKdYYI4+oJSktQvFs5luSzF2W128CnG3VcdKnbAXwocwZSU1WqXpvQ4TVH+VD9n7+lx' +
  'wRhlH3BZokcshLgSfCa8elKfpJjxRhTBDyg/oBTgnDOCS4AYBjnloMAsI5zjBOwoq45pCRDnjDwcOB6AjylGJQb1xgkQeEbpAYMd' +
  'oxnge1ytfCTHCYhTWuIEVG4CWoi0DDprfTi1TG/uWpq7NAzNmS9cbepbU81257PAdsNJ4Fvfm/irNzCHFJnj0Skb7sZv1+I55q+C' +
  'kRhrWfH2tzfrN5Y9rL7dkS4wI72nKFbe8co0hqtq6xXAWlaDr7P8/838bOrM3cliolnOfKo5S8fQJuFiqbmz0DXtwPVmk9ntmZ+J' +
  'zM/eVI+jr2d+bRrD9U2ZVwjL8UjHJ15/iyOvt28Ux/8AUEsDBBQAAAAIAMpRgV2DTWzImQYAAMggAAATAAAAeGwvdGhlbWUvdGhl' +
  'bWUxLnhtbO1ZS48buRG+B8h/IHiX1ZK69Ri4ZyG1pPXaM7bhkR3ssdRNddPiQyCpmREWBgLvKZcAATZBLgFyyyEIskAWyCKX/BgD' +
  'aySbHxF0tx5NifJjPV5skFEf1GR/VfxYVSwWyLufXHOGLonSVIoQN+54GBERy4SKNMRPJ+NaFyNtQCTApCAhXhGNPzn9+c/uwonJ' +
  'CCfomjOhTyDEmTGLk3pdxxnhoO/IBRHXnM2k4mD0HanSeqLgioqUs3rT89p1DlRgJICTEE8IB5QQ9Gg2ozHBpxv1I0Y4EUbnHTFT' +
  'F3ExZilTwSbzRv6nVzpiCl0CC/EVFYm8mpBrgxEDbSKmQuwVP1w/vVvfCjFzRLYiNy5+a7m1QDJvFnIqnW4FfT/w2/2t/map/xA3' +
  '6ozao/ZWXwGAOCZizcXW2WlG/hpbAZWvDt3DzrDVsPAV/a0DfD/IHwvf2uH9A/x4HO1sWAGVr8EBPhj0BkNbf7DDtw/wHa8/9DsW' +
  'vgBljIr5AdoL2q1oM9stZCbZPSe8F/jjTnMN36Hqlegq5YU5Fmscnks1lsIUzgVDBTKrBZlBTEIcAaNTRdEZTTOD0QKE1CTEXtMb' +
  'ey2vWTx+8VZ4FE4IVKTLrlgfdOV8kI4VXZgQ31+AwBXId99+++rlN69e/v3Vl1++evnX9diHcvdApFW57//0m//84Zfo33/74/df' +
  '/daN11X867/86vU//vkm9cai9buvX3/z9Xe///W//vyVA95XMK3CJ5QTjR6SK/REchCuAchUvZ/EJANqSUAmOTiAI5NZwIcrYC7c' +
  'gNgmfKaoSFzAT5fPLa4XmVoa6gA+yLgFPJeSDaRyTudBPlZ1OkuRugdXyyruCcCla+xoz8Gj5SIjnLpURhmxaD5mIAykRBCD8m9y' +
  'TohD7HNKLbue01hJLWcGfU7RAKjTJBM6NW6he5QDg5WL4CQDyzbnz9BAMpf6Ibm0kSBSYC6VhFlm/BSWBriTMXBWRZ6ByVwkL1Yq' +
  'tgyujQKREibRKCFau2QeqZVF9wEw6nb7OVtxG6kMnbuQZyBlFTmU8ygDvnBypiKrYj/TcykZoMfSOElIe4XkbckoiKPufkaJeb9l' +
  '/ZSmmTtA8i9L5VoSRNrrccVmQFzK+4pb2bWvqDM6BsvUCu0zQhhcQUIIevqZCy8X0k36fkZEeo+4bHMf7FjN24Jogoq6xuFYqq2Q' +
  'vSCpPMLnfLWXeFYgOKhjmh/O7ZAZTRV1ptJHLJ5bqZSqfNG6STzSHN5J6+MMrLDK29odrysl3neNXazU8x8gQ95bRip4Z9tMgBF3' +
  'wEyAojNXup2AnbF2IvlyKsSWTrmZvWh3bqjv1TucircWP3tlT/DjlD0freC5+VLnWErZL3CO4f4Hy5ohLMVjIrLbqua2qvm/rGqO' +
  'reXbWua2lrmtZX60WmZXvtSrpzyFFn70yGdGGbswK0bOdFH4aMloMqaMFY1CaHvCtMgiptbDWbhUQfGOlDS/oCa7yGBBQtwoRkj1' +
  'WnWq0ULqEHv4qO6i9Fryc5mUvY3G5lATTjSYXb8XbPsNFabsbXd2p3db9UUr1VUCQaH03UlUBrNJtBwkOq13I9HwbopFz8Gi23gT' +
  'i3rFK4wKBPmJeOCXjJCOgZEk91Mpv/HujXv6mDHtaTcd0+v5N+Zpi0Ql3GwSlTDMICH73Tfs617P7eqmk0an+zF8XT/MDUzYLXQV' +
  '4nYr8DCKYRHiGQODUcwXSYh1nqmApSLEsVkb+odkloXSZgg6K2HFp3L+nBqiEKM8xN2qG5jYcWs0O95Pl1zP++lZrr7vZDKbkdgc' +
  '6dk1z7QplTi/fiA4b8ilIeoiS67QlC3VE0hCHHQauQETqs3WmglVleDeWXEvXa2XonXZsluiwBYZrHeUajIv4cX7lk5lHgXT/VnV' +
  'XSacpuOb2HXfLrSXNI9sIJ2jWezjbfIVVi03q8CZ63rdt+wSH74hVKh13dRabmrH9o4bLAgqw7WP2K35xj3pA3aD/aitV+rKonVw' +
  'qy2nz0lshmQGS2Z0eTh2bRREm/vIMhMUvZvscm3QUtEQf+EFfT9qBlHN6wajmt/yvVo36Ldq/SBoNUZBwxsOmi/w6V2T8UZQjj0G' +
  'TtlqfW1f9B9c3fNNqX0nlrwuizq4XggXV/eNpnV1X9bJaJJ/x4gmIf6i3Rz3Wr1Bu9Zr9cc1fzjo1npRe1AbtqPOcDyMgm5v/AKj' +
  'ywLs91uR3x51a+1GFNX8tpfT7/ZqHb/Z7Pudfnfk91+sbU2uzeZ/Y96C1+l/AVBLAwQUAAAACADKUYFdqqwh7yMFAABRHAAADQAA' +
  'AHhsL3N0eWxlcy54bWztWf+PmzYU/33S/gfkTtN1Ggfm20EK3C7hkCp1VaXepP1wUkXASazZODPOjbTq/z4ZQiBNLiG5XFtNu0hn' +
  '++H3eZ/3njHP4F+XlCgPiBeY5QGAlzpQUJ6yDOfTAPxxF6suUAqR5FlCWI4CsEQFuA5//MEvxJKg9zOEhFJSkhcBmAkxH2hakc4Q' +
  'TYpLNkd5ScmEcZqI4pLxqVbMOUqyQipRohm67mg0wTmoEQY07QNCE/7XYq6mjM4TgceYYLGssIBC08Hrac54MiYoACW0klQpocMN' +
  'peSNkUq6ZYfilLOCTcRlyqjGJhOcom26nuZpSdoiOdw4DQnamm5s+F7yE5EsjaMHLNMHQj9f0JiKQknZIhcBMNYipW5eZwGAjgWU' +
  'OqAjlsmULpfLe5XSezXL7pXZbEDpoCiAtlPX3tT9cPHz3wsmXv1UN78oL3598UK/1PUPL19tXbu/aK7e77hat2rdXF9XAL99eCl5' +
  'aCu/Qn/C8tY9KP2TktAvPioPCQkAhHJ+ygjjCs4zVKIsAG7lS0JRPWeUEDzmWAonCcVkWYsNKahiv5pHcc54Zb62Uf8fax1rRm9r' +
  'ysWQZcuXW3CbxPuRfJyPuYOPYZ5G6Om+4UOhsu3npnY4fmtQZweo93VzeT6AToSEXNEBOALy8E2wtqMfzsQNxwnZR71q5L2NCVnf' +
  '2w6oBaE/T4RAPI8xIcqqf7ecowDkLEc1TDXvwOwpT5bQsPsrFIzgTLKYjir/+HQcgDiODfmrYDqqTwSNPPk7M2hsu44ZnRvUi6LR' +
  '6FHQqilCf8x4hvg6myZoRKFP0ERooc/xdCZbweaavCgEo1roZziZsjwh0kCj0dVUqrojABRleEFBs/i2XZaTV1Z661Szz0xpVP0d' +
  'R6mj01LqrSLYvGHfW6eevtvXVacI/RQR8l4i/jnZSG056dQIuqwQ8nUXE7Lq1jD1QPtCaVVY1GrwcT0lmc/JMmbS8nqECWlHw2p2' +
  'O74heJpT1FV4x5lAqagq3m0qei8iMkDdcNTB6cTFcE8KjFJOdkeoo2222sYj2t04wY04we24QBD6STNUZozjjywXcptOUS4QB/KA' +
  'IHDakUj3y8njFK2WovmdUrQP52CT4p6MOMdiHe/gTncs76g1VVt9u6BjxOOqij/gl/vUGK0OG8/H0DhjFjuL1v5OFy18/oXWk5Rx' +
  'Qg6+zOv+zBgnuL3fwtcIRu+t4NxUDxHrvd+dnCXveSx0l/9jC8HYv/6bouBgXP/hyfwOlQ2PvQHtT6ZPqntT7Ka+qg7BYdb/Fw//' +
  '2X24x/MLHhO3k9bh2Sl/61Q/d2H15LLl2QurqxbTOn9mjn6sfqPNdtfOqq1Oep3z8MZpeC1V5EuwAIwWnKM8XSpmQ1XekHywwFkA' +
  'Po2g5bk3pqW6sR2rlq4P1Rt9aKrQuDWvbm0jdm/Nz9Vbti9g30oPScf78QITgfPXzfFxt4JiNSpGh4V+pUeRY1+pdgwj1fIMqLpR' +
  'HKveUI9s88Yb2nD0efPQW4R+Vrbn3cqkkF9eNiOiAyVDk2RBxN36YgDa/u/VqwljPesdfmBiNavtv5EPuvoVLSrFm0JUrbLgOACf' +
  'bodXXnQbG6qrD13VMpGtevYwUm1rNIyi2NMNffS58/3nCV9/qk82oV9Ca1AQnCK+cnZF/n0rC0BnUNOv4ofKDe6e4eg3NtTV2NSh' +
  'ajmJq7qOaauxDY3IsYa3dmx3uNsnfiXSNQhb8vZAYIoIztEm/buuNAByuMcJrcmE1n4LDP8FUEsDBBQAAAAIAMpRgV3Cr/Va0QYA' +
  'ALoUAAAUAAAAeGwvc2hhcmVkU3RyaW5ncy54bWytWM1WW8kR3ucp6mgxmTlHv3hkgwLMUUAekyDQAcYZVpxSd0m3nb7dl65ujGY1' +
  '75AXSJaz8Cq7LMOb5Elyuq+EBfcKe7DZCLr656uqr74qtPvDba7hhhwra/YavXa3AWSElcrM9xo/XbxubTeAPRqJ2hraayyIGz/s' +
  '/2GX2cNtrg3vNTLvi0GnwyKjHLltCzK3uZ5Zl6PntnXzDheOUHJG5HPd2ep2X3ZyVKYBwgbj9xq97W4DglHXgQ7KlZ1eY3+X1f6u' +
  '3z+w+g2hJLfb8fu7nbhYGgpnc+uVNUemfExZ8zl7ru4XLxYFbTxxgvlmY+11E6dEzZGaxZxd8fvuPifvlZkPxUYvlXy8zH8Pz3Dg' +
  '3KPzh+jpQj0rACMjP3n6R2dDUe/L0HunpsET1CVgEm+oXYS6ZJYWgznBt38efVdvrk3bOWmtzLzeOD4/m9TftUwT1PtW7jk6rDz2' +
  '15+egAYpIxCD+tSukZFP7MEEqDYKHyP+8/i4NuqfVzAb6P/ZBP6dDPwU2c7oOihHORkPx3RDurpB2DwnI6lSOcuzlfVD9FhLtNPp' +
  'OxK+klfvlJlXLiGhcqzA2eTHmPIpuZibx5YDazwqU2/8+fwQUpltqKOaXP3l/PQEJuizx4YjhnHQXjHpGi9ParYfkiaPU12tK+9U' +
  'AW9RB+IapsogfG2AzwglnBq9qBrYOyU8jKSqQJug86baOVb+wLEVqGPpRKiVbOtkrTn8RklJFRJL9Hjl7PvBzmPLDWol4SY5DVlt' +
  'M1vf8th2rK6DkijU3b8rjx44wsplQ1nD6Cm+w8erI61yZaoXnFFub2pyQHmh8Rd04K2syPDb5RTRb3fbW92tfne722v1tq++f3XV' +
  '7zcnZ0cHo6vhyeHV5Ox0fHpxdHrSTL2xlRdN4ibdenIGdTNRs/mq+aqWs/AN5sWfYLJSgXq1+7auT1WFTxcZmpCTU6IJ/S6IDB0K' +
  'T46hBRcZAacCBjsDTT6to5Ed68CEWJQMCEVJMQhMDN6CkmS8mi3AZwTKU96Gv6HOo4IrI3SQcVumuMw1KAOoNUQlCkaJBJTB0Rxd' +
  'nMHSDaA+OgEcRAbIYJ0kx20Y3WJeaBrAxdnb4fHW9qutlxsEp1mWHTg0cxpAN6LdWf5AC8ZowgyFD47cHxk4zOfEniQ48qg0pGS1' +
  '4SJiVwzG+uRiWgafob/3UwT2No/hea+0hgIXMLMOFjY4KMoab8OlDSDQxLhBKCKWbZBqrjzDlGbWUbpdltCh0BgfP7Tp3XgmRiyF' +
  'AaTVGh2wmpv1ePR22jv9Z4TiPiAXa97RvVPRHU7+lN4v3ZloQiaQdQBFcI6MWAAv8qnVD0B2u+0XLypFrS2ThGPFHloQR5EYzBgt' +
  'STNlaPV0SXHg5dCx7PFTjIetAVI+IwfCEXrqgIyaTBGQoxTPxLxiUyVtBiEya5lgSv49kQFHMoj4ogOhCR0aQTBFOacYVqm40LiI' +
  'eFh5WkVOuY8vt79OlhY2pMC/zyKoYEyKCXBUeGtKiqaC/O8/1+em8nD0a0oQ/4mRQZOMhTkLsRiq6JaNurkczCR6iroAXuW0zoyl' +
  'd/A6Fe8ALi8vL1vjcevwELJskOcDrkj9x7vjOPc1b544Eqqi2UORukpUMQSN5d21jeZCFRYkPbGjfGG1wZrqiPOaRIbxEmVUDZh7' +
  's7/7zeXKVNE+KdjHCAIlmXSFJu+QYdGxYO7+k5OzDNeBIBjgiA6CV1r9gqXnS9FWAh2QBnT+7oMI2j7S7gVBlMQo3dYBmdgGkUEj' +
  'x2pP+h0dpyjgOv2KMtlMjO1SxcuAy/VnmvG4BW0ZCpJKWn5OSUALRhzhF2UiJMENGY9RyskpaaGwyb0ZTp0SaDy1YRT9MRZo/WQM' +
  'FGkQWpHxBAXO0d39a3V8qXm2DZNAsZ0FRgcZsseo4Xcf5spbbsOJLZuisFEHjQK++xD1z3KEJtWNYmzD6F0cKuwAet/v7HS/RAlG' +
  'n3Chin9kQCCnSKX97O9+S+maqXlwaKSNfCkqvG6WNBDWOeLCGhmldLVvmvrA2jtxGkkWjyJDab/7OqF5qM/xA0GQcygR/vfrP+DY' +
  'MvBStYuYqGX3UC6SETcW/gDSTNmE1XAIFh5NfhV2PgMLaZqr2LXhOihyZFIKOHI2ASIfvw7yqZhdGl4hJUqvDcMleg5r6L+olzxg' +
  'UGprsWqWuHLL3qU6kJEbPvGrIKesfECONox0DWdKv+PK3GGOjqlEP4uix2WvwZq6v28IpTouILMOofXwz3tJTRFaz+aqR9gBDIfD' +
  '4bJJvHkzGI8H5+drHIsTe6vbb/W60OsPXnQH3Woxfi6WlX5/KZqXrV6/Bk2H2e//H1BLAwQUAAAACADKUYFdO20yS7wAAABCAQAA' +
  'IwAAAHhsL3dvcmtzaGVldHMvX3JlbHMvc2hlZXQyLnhtbC5yZWxzjc/BasMwEATQeyH/IPYeye4hlGI5lxLItXU/QJXXsqi0EtpN' +
  'cf4+1yb00OMw8IYZjltO6gcbx0IWet2BQvJljhQsfE6n/QsoFkezS4XQwhUZjuPuaXjH5CQW4jVWVltOxBZWkfpqDPsVs2NdKtKW' +
  '01JadsK6tGCq898uoHnuuoNpvw0Y70x1ni2089yDmq4V/2OXZYke34q/ZCT5Y8LUFkmwfaBIpMCgJtcCigWtH7vH3OuvSGDGwdw9' +
  'H29QSwMEFAAAAAgAylGBXRAzDL6WAQAANBUAACcAAAB4bC9wcmludGVyU2V0dGluZ3MvcHJpbnRlclNldHRpbmdzMS5iaW7t1LFq' +
  '20AYwPG/rLYxXtpAoUuHkjFY1MZK7bHBkhMXqzKSHDwVRHwFQaozJwWTlgwhc94gD5NH8ANkypChlD5AFxcpThuoKU3X3E+g77u7' +
  'jw/uJM4jYR+FJEPykZxXDFEkpGWeI8sZhx6rGI/MJ5eMn5uWQfF8rcnqBIOnjCsVDMYVE4MuMYqceGWP+zLuxMoyLhaLxU4/tO/W' +
  'Of33ow3m1M36+tWHs/BvPR+X79e/emsPz32+/RwIvehdkT/jgi806GDTo0GTHttYuLyhhY2FjUObNhYdWri4WDRoY9OhSZsuDVps' +
  'laNjIHBDZzBglCZKZEU2jKdChclnwcCNIjfAV4lI8zhPZMrQD6Jgux8RiEweHJZzgcj8aZE16coDqTw5ETfZ6v3U12HPdrzbMziv' +
  'TTdeAt8AE/hh+FX7euadfl/bfXGxdVLsf7Bco/q7z+14cxmL8Vtg7+agcJDsc8gnRHnDjMgQKIbEZGTMkCgm/FnpMyP9x9ouiiOm' +
  '5ISIcqW40XKO/vfX0DRN0zRN0zRN0zTtgfkJUEsDBBQAAAAIAMpRgV3e7kD1kQEAACUDAAARAAAAZG9jUHJvcHMvY29yZS54bWx9' +
  'kltr3DAQhd8L/Q9G77Ys59IgvA5N2kCgoaHZ0NI3VZrsqrEuSLOx/e+L5V3vblj6pplz9Gl0mPq6N232BiFqZxeEFSXJwEqntF0t' +
  'yPPyLr8iWURhlWidhQUZIJLr5uOHWnouXYDH4DwE1BCz3rQ2cukXZI3oOaVRrsGIWDgPtjftiwtGYCxcWFEv5KtYAa3K8pIaQKEE' +
  'CjoCcz8TyRap5Iz0m9AmgJIUWjBgMVJWMLr3IgQTT15IyoHTaBw8nLTuxNndRz0bu64rurNkrcqS0V8P357SV3Ntx6wkkKZWkqPG' +
  'Fpqa7o9K8rj58xckTu25UJLLAAJdaD57IdeQPX6/T5Zdewz8FYbOBRWbmh5VSnIFUQbtUTs7oY8a0vNWRHxwSr9oUDdDc3t/8/VH' +
  'wrwTRm+ANx0n0lG1DXeaCVTWR82nCHfKz7PbL8s70lRldZGzMmcXS3bOqyt+Xv4exzq6vwea7fv/J17mjOXVp2VVJiI7IO4AaXwp' +
  'EFYuDNP4+yqtrEWw+IQCN9sYT7YOF7v5B1BLAwQUAAAACADKUYFd4CW5FKQBAABtAwAAEAAAAGRvY1Byb3BzL2FwcC54bWydk8Fu' +
  '2zAMhu8D9g6G7oncrCiGQFbRJRtyWLEASXstWJlOtMqiICqGvbfZs+zFBieI67SHAbv95E9RnyhJ3ba1yxqMbMkX4mqaiwy9odL6' +
  'XSEett8mn0XGCXwJjjwWokMWt/rjB7WOFDAmi5y1tfNciH1KYS4lmz3WwFMK6NvaVRRrSDyluJNUVdbgksyhRp/kLM9vJLYJfYnl' +
  'JAwNxanjvEn/27Qk0/Px47YLyEKruxCcNZAseX1vTSSmKmVfW4NOybGplmQ2aA7Rpk7nSo5DtTHgcBEp6Aoco5KvCbVC6Ie2BhtZ' +
  'qybNGzSJYsb2FxZiJrJnYOxxCtFAtOCTOJWdgqN2gVPUK/oJnJWYmT+/nTk4UnLwjnK8ZKzttZ4dC+z1m0I58GglL0m3NjnkH9Ua' +
  'YvoX+JFBjFFtWaJ/CtEanNRhDDqodW++O8IZ5s329+Bhh70xqAXVAXynlRzUd+tf+CFsaQkJz3dxmVSbPUQsl2SGuxoSatUFjM76' +
  'ly/A2E/kMh5CXuzB77A8t3hv9A/r8fR79NXNNP+U58f3dM4p+fpP9F9QSwECFAMUAAAACADKUYFdIYxGOmQBAACMBQAAEwAAAAAA' +
  'AAAAAAAAgAEAAAAAW0NvbnRlbnRfVHlwZXNdLnhtbFBLAQIUAxQAAAAIAMpRgV21VTAj6wAAAEwCAAALAAAAAAAAAAAAAACAAZUB' +
  'AABfcmVscy8ucmVsc1BLAQIUAxQAAAAIAMpRgV1BC0shDAMAAEMHAAAPAAAAAAAAAAAAAACAAakCAAB4bC93b3JrYm9vay54bWxQ' +
  'SwECFAMUAAAACADKUYFdSqmmYfIAAABHAwAAGgAAAAAAAAAAAAAAgAHiBQAAeGwvX3JlbHMvd29ya2Jvb2sueG1sLnJlbHNQSwEC' +
  'FAMUAAAACADKUYFdWPZ3/2QEAAA4FgAAGAAAAAAAAAAAAAAAgAEMBwAAeGwvd29ya3NoZWV0cy9zaGVldDEueG1sUEsBAhQDFAAA' +
  'AAgAylGBXWmatLskBgAAlhQAABgAAAAAAAAAAAAAAIABpgsAAHhsL3dvcmtzaGVldHMvc2hlZXQyLnhtbFBLAQIUAxQAAAAIAMpR' +
  'gV2DTWzImQYAAMggAAATAAAAAAAAAAAAAACAAQASAAB4bC90aGVtZS90aGVtZTEueG1sUEsBAhQDFAAAAAgAylGBXaqsIe8jBQAA' +
  'URwAAA0AAAAAAAAAAAAAAIAByhgAAHhsL3N0eWxlcy54bWxQSwECFAMUAAAACADKUYFdwq/1WtEGAAC6FAAAFAAAAAAAAAAAAAAA' +
  'gAEYHgAAeGwvc2hhcmVkU3RyaW5ncy54bWxQSwECFAMUAAAACADKUYFdO20yS7wAAABCAQAAIwAAAAAAAAAAAAAAgAEbJQAAeGwv' +
  'd29ya3NoZWV0cy9fcmVscy9zaGVldDIueG1sLnJlbHNQSwECFAMUAAAACADKUYFdEDMMvpYBAAA0FQAAJwAAAAAAAAAAAAAAgAEY' +
  'JgAAeGwvcHJpbnRlclNldHRpbmdzL3ByaW50ZXJTZXR0aW5nczEuYmluUEsBAhQDFAAAAAgAylGBXd7uQPWRAQAAJQMAABEAAAAA' +
  'AAAAAAAAAIAB8ycAAGRvY1Byb3BzL2NvcmUueG1sUEsBAhQDFAAAAAgAylGBXeAluRSkAQAAbQMAABAAAAAAAAAAAAAAAIABsykA' +
  'AGRvY1Byb3BzL2FwcC54bWxQSwUGAAAAAA0ADQBsAwAAhSsAAAAA';

/**
 * Arma el .xlsx de precios/killers de Walmart SOBRE la plantilla de Excel (WM_PLANTILLA_B64) y le agrega solo las filas de datos.
 * 1-dic: el archivo exportado por Google Sheets lo rechazo Walmart ("Error status ... unexpected error"); este conserva
 * el empaquetado de Excel, la hoja oculta, las listas desplegables y los estilos del archivo que Walmart si acepto.
 *
 * filas: arreglo de filas [A,B,C,SKU,MSRP,PRECIO,ACCION,TIPO,PROMO,INICIO,FIN] (las arma wmGenerarArchivo / spFila_).
 * Fechas J y K: Date cuya hora de reloj (en la zona del Sheet) YA es la hora UTC (lo deja wmAUtc_).
 * Devuelve un Blob .xlsx.
 */
function wmXlsxDePlantilla_(filas, nombreArchivo) {
  var tz = SpreadsheetApp.getActive().getSpreadsheetTimeZone();
  var zip = Utilities.newBlob(Utilities.base64Decode(WM_PLANTILLA_B64), 'application/zip', 'plantilla.zip');
  var partes = Utilities.unzip(zip);
  var iSheet = -1, iSst = -1;
  for (var i = 0; i < partes.length; i++) {
    var nom = partes[i].getName();
    if (/xl\/worksheets\/sheet2\.xml$/.test(nom)) iSheet = i;
    if (/xl\/sharedStrings\.xml$/.test(nom)) iSst = i;
  }
  if (iSheet < 0 || iSst < 0) throw new Error('La plantilla de Walmart no trae sheet2.xml o sharedStrings.xml.');

  var hoja = partes[iSheet].getDataAsString('UTF-8');
  var sst = partes[iSst].getDataAsString('UTF-8');

  // --- textos compartidos: los de la plantilla + los nuevos (SKU, acciones) ---
  var m = sst.match(/<sst[^>]*\bcount="(\d+)"[^>]*\buniqueCount="(\d+)"/);
  if (!m) throw new Error('sharedStrings de la plantilla sin count/uniqueCount.');
  var cuenta = Number(m[1]);
  var items = sst.match(/<si>[\s\S]*?<\/si>/g) || [];
  var unicos = items.length;
  var indice = {};   // texto -> posicion
  items.forEach(function (si, k) {
    var t = si.match(/^<si><t(?: [^>]*)?>([\s\S]*?)<\/t><\/si>$/);
    if (t) indice[t[1]] = k;
  });
  var nuevos = [];
  function idStr_(txt) {
    var x = wmXmlEsc_(txt);
    cuenta++;
    if (indice.hasOwnProperty(x)) return indice[x];
    var pos = unicos + nuevos.length;
    indice[x] = pos;
    nuevos.push('<si><t' + (/^\s|\s$/.test(x) ? ' xml:space="preserve"' : '') + '>' + x + '</t></si>');
    return pos;
  }

  // --- filas de datos (mismo formato que la fila 10 de la plantilla) ---
  var CF = { SKU: 3, PRECIO: 5, ACCION: 6, TIPO: 7, PROMO: 8, INICIO: 9, FIN: 10 };   // col-fija: las filas las arma wmGenerarArchivo / spFila_ en orden A..K
  var xs = [];
  for (var k = 0; k < filas.length; k++) {
    var f = filas[k], r = 10 + k;
    var promo = f[CF.PROMO];
    xs.push('<row r="' + r + '" spans="1:11" ht="15.75" thickBot="1">' +
      '<c r="D' + r + '" s="16" t="s"><v>' + idStr_(String(f[CF.SKU])) + '</v></c>' +
      '<c r="F' + r + '" s="17"><v>' + wmNumXml_(f[CF.PRECIO]) + '</v></c>' +
      '<c r="G' + r + '" s="5" t="s"><v>' + idStr_(String(f[CF.ACCION])) + '</v></c>' +
      '<c r="H' + r + '" s="5" t="s"><v>' + idStr_(String(f[CF.TIPO])) + '</v></c>' +
      (promo === '' || promo === null || promo === undefined ? '<c r="I' + r + '" s="17"/>' : '<c r="I' + r + '" s="17"><v>' + wmNumXml_(promo) + '</v></c>') +
      '<c r="J' + r + '" s="7"><v>' + wmSerieExcel_(f[CF.INICIO], tz) + '</v></c>' +
      '<c r="K' + r + '" s="7"><v>' + wmSerieExcel_(f[CF.FIN], tz) + '</v></c></row>');
  }
  var ultima = 9 + filas.length;

  // --- armar la hoja Price ---
  var corte = hoja.indexOf('</sheetData>');
  if (corte < 0) throw new Error('sheet2.xml de la plantilla sin </sheetData>.');
  hoja = hoja.slice(0, corte) + xs.join('') + hoja.slice(corte);
  hoja = hoja.replace(/<dimension ref="[^"]*"\/>/, '<dimension ref="A1:K' + ultima + '"/>')
             .replace(/<pane [^>]*\/>/, '<pane xSplit="4" ySplit="9" topLeftCell="E10" activePane="bottomRight" state="frozen"/>')
             .replace(/<selection pane="bottomRight"[^>]*\/>/, '<selection pane="bottomRight" activeCell="E10" sqref="E10"/>')
             .replace(/G10:G\d+/g, 'G10:G' + Math.max(ultima, 10))
             .replace(/H10:H\d+/g, 'H10:H' + Math.max(ultima, 10));

  // --- textos compartidos nuevos ---
  var sstNuevo = sst.replace(/(<sst[^>]*\bcount=")\d+("[^>]*\buniqueCount=")\d+(")/, '$1' + cuenta + '$2' + (unicos + nuevos.length) + '$3')
                    .replace('</sst>', nuevos.join('') + '</sst>');

  partes[iSheet] = Utilities.newBlob(hoja, 'text/xml', partes[iSheet].getName());
  partes[iSst] = Utilities.newBlob(sstNuevo, 'text/xml', partes[iSst].getName());
  var xlsx = Utilities.zip(partes, nombreArchivo);
  xlsx.setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  return xlsx;
}

function wmXmlEsc_(t) {
  return String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

/** Numero para el XML: sin comas, sin notacion cientifica, 2 decimales como maximo. */
function wmNumXml_(v) {
  var n = Math.round(Number(v) * 100) / 100;
  if (!isFinite(n)) throw new Error('Precio no numerico en el archivo: ' + v);
  return String(n);
}

/** Fecha -> numero de serie de Excel, tomando la hora de reloj de la fecha en la zona del Sheet (ahi ya viene en UTC). */
function wmSerieExcel_(fecha, tz) {
  if (!(fecha instanceof Date) || isNaN(fecha.getTime())) throw new Error('Fecha invalida en el archivo.');
  var p = Utilities.formatDate(fecha, tz, 'yyyy-MM-dd-HH-mm-ss').split('-').map(Number);
  var ms = Date.UTC(p[0], p[1] - 1, p[2], p[3], p[4], p[5]);
  return String(Math.round(ms / 86400000 * 1e10) / 1e10 + 25569);
}
