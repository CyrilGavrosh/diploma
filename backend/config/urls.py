"""
URL configuration for config project.

The `urlpatterns` list routes URLs to views. For more information please see:
    https://docs.djangoproject.com/en/5.2/topics/http/urls/
Examples:
Function views
    1. Add an import:  from my_app import views
    2. Add a URL to urlpatterns:  path('', views.home, name='home')
Class-based views
    1. Add an import:  from other_app.views import Home
    2. Add a URL to urlpatterns:  path('', Home.as_view(), name='home')
Including another URLconf
    1. Import the include() function: from django.urls import include, path
    2. Add a URL to urlpatterns:  path('blog/', include('blog.urls'))
"""
from django.contrib import admin
from django.urls import path

urlpatterns = [
    path('admin/', admin.site.urls),
]
from catalog.views import catalog
urlpatterns += [path("api/catalog/", catalog)]
from catalog.views import institution_detail
urlpatterns += [path("api/institutions/<int:pk>/", institution_detail)]
from catalog.accounts import account
urlpatterns += [path("api/account/", account)]
from catalog import office
urlpatterns += [
    path("api/office/<int:pk>/", office.office),
    path("api/photos/<int:pk>/", office.photo),
    path("api/preview/<int:pk>/", office.preview),
]
from catalog.moderation import moderation
urlpatterns += [
    path("api/manage/review/", moderation, {"required_role": "admin"}),
    path("api/manage/review/<int:pk>/", moderation, {"required_role": "admin"}),
    path("api/moderation/", moderation),
    path("api/moderation/<int:pk>/", moderation),
]
from catalog.management_api import manage
urlpatterns += [
    path("api/manage/<str:key>/", manage),
    path("api/manage/<str:key>/<int:pk>/", manage),
]
